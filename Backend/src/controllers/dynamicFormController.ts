import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import DynamicForm, { ICampoFormulario, IDynamicForm } from '../models/DynamicForm';
import DynamicFormSubmission, {
    IActividadSeleccionada,
    IDatoRespuesta,
    IEntradaSeleccionada,
    ITicketQr
} from '../models/DynamicFormSubmission';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth';
import { uploadImage } from '../utils/imageUpload';

const normalizeSlug = (raw: string = ''): string =>
    raw
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

const generateUniqueCode = (prefix = 'MPO'): string => {
    const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'MPO';
    const random = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `${cleanPrefix}-${random}`;
};

const resolveImageAsset = async (value: string | undefined, folder: string): Promise<string> => {
    if (!value) return '';
    const uploaded = await uploadImage(value, folder);
    return uploaded || '';
};

const isMissingRequiredValue = (tipo: string, valor: any): boolean => {
    if (tipo === 'checkbox') return valor !== true;
    if (valor === undefined || valor === null) return true;
    if (typeof valor === 'string') return valor.trim().length === 0;
    return false;
};

const computeQrCuposInfo = (form: Pick<IDynamicForm, 'qrConfig'>) => {
    const qr = form.qrConfig;
    if (!qr?.rangoHabilitado || typeof qr.numeroMin !== 'number' || typeof qr.numeroMax !== 'number') {
        return null;
    }
    const numeroMin = qr.numeroMin;
    const numeroMax = qr.numeroMax;
    const capacidadTotal = Math.max(0, numeroMax - numeroMin + 1);
    const ultimoNumero = typeof qr.ultimoNumero === 'number' ? qr.ultimoNumero : numeroMin - 1;
    const disponibles = Math.max(0, numeroMax - ultimoNumero);
    const emitidos = Math.max(0, Math.min(capacidadTotal, ultimoNumero - numeroMin + 1));
    return {
        rangoHabilitado: true,
        numeroMin,
        numeroMax,
        ultimoNumero,
        capacidadTotal,
        emitidos,
        disponibles,
        agotado: disponibles <= 0
    };
};

const getIssuedQrBounds = async (
    formularioId: mongoose.Types.ObjectId | string
): Promise<{ minIssued: number | null; maxIssued: number | null }> => {
    const [bounds] = await DynamicFormSubmission.aggregate([
        { $match: { formularioId: new mongoose.Types.ObjectId(String(formularioId)) } },
        { $unwind: '$tickets' },
        { $match: { 'tickets.numeroQr': { $type: 'number' } } },
        {
            $group: {
                _id: null,
                minIssued: { $min: '$tickets.numeroQr' },
                maxIssued: { $max: '$tickets.numeroQr' }
            }
        }
    ]);
    return {
        minIssued: typeof bounds?.minIssued === 'number' ? bounds.minIssued : null,
        maxIssued: typeof bounds?.maxIssued === 'number' ? bounds.maxIssued : null
    };
};

const suggestNextQrRange = async (): Promise<{ numeroMin: number; numeroMax: number }> => {
    const latest = await DynamicForm.findOne({
        'qrConfig.rangoHabilitado': true,
        'qrConfig.numeroMax': { $ne: null }
    })
        .sort({ 'qrConfig.numeroMax': -1 })
        .select('qrConfig.numeroMax')
        .lean();
    const nextMin = (latest?.qrConfig?.numeroMax || 0) + 1;
    return { numeroMin: nextMin, numeroMax: nextMin + 99 };
};

const normalizeAndValidateQrConfig = async (
    rawQrConfig: any,
    excludeFormId?: string
): Promise<IDynamicForm['qrConfig']> => {
    const base: IDynamicForm['qrConfig'] = {
        habilitado: rawQrConfig?.habilitado !== undefined ? Boolean(rawQrConfig.habilitado) : true,
        modo: rawQrConfig?.modo === 'unico' ? 'unico' : 'individual',
        tituloPase: rawQrConfig?.tituloPase || 'Entrada Digital',
        rangoHabilitado: Boolean(rawQrConfig?.rangoHabilitado),
        numeroMin: null,
        numeroMax: null,
        ultimoNumero: null
    };

    if (!base.rangoHabilitado) {
        return base;
    }

    const numeroMin = Number(rawQrConfig?.numeroMin);
    const numeroMax = Number(rawQrConfig?.numeroMax);
    if (
        !Number.isInteger(numeroMin) ||
        !Number.isInteger(numeroMax) ||
        numeroMin < 1 ||
        numeroMax < numeroMin
    ) {
        throw new Error(
            'El rango de numeración QR debe tener enteros válidos (mínimo >= 1 y máximo >= mínimo).'
        );
    }

    const overlapQuery: Record<string, any> = {
        'qrConfig.rangoHabilitado': true,
        'qrConfig.numeroMin': { $lte: numeroMax },
        'qrConfig.numeroMax': { $gte: numeroMin }
    };
    if (excludeFormId) {
        overlapQuery._id = { $ne: excludeFormId };
    }

    const overlapping = await DynamicForm.findOne(overlapQuery)
        .select('titulo qrConfig.numeroMin qrConfig.numeroMax')
        .lean();
    if (overlapping) {
        throw new Error(
            `El rango #${numeroMin} - #${numeroMax} se cruza con "${overlapping.titulo}" (#${overlapping.qrConfig?.numeroMin} - #${overlapping.qrConfig?.numeroMax}). Los números de QR no pueden repetirse.`
        );
    }

    let ultimoNumero = numeroMin - 1;
    if (excludeFormId) {
        const { minIssued, maxIssued } = await getIssuedQrBounds(excludeFormId);
        if (minIssued !== null && numeroMin > minIssued) {
            throw new Error(
                `No puedes subir el mínimo a #${numeroMin} porque ya se emitió el QR #${minIssued}.`
            );
        }
        if (maxIssued !== null && numeroMax < maxIssued) {
            throw new Error(
                `No puedes bajar el máximo a #${numeroMax} porque ya se emitió el QR #${maxIssued}.`
            );
        }
        ultimoNumero = maxIssued !== null ? maxIssued : numeroMin - 1;
    }

    base.numeroMin = numeroMin;
    base.numeroMax = numeroMax;
    base.ultimoNumero = ultimoNumero;
    return base;
};

const getActivityOccupancyMap = async (
    formularioId: mongoose.Types.ObjectId | string
): Promise<Map<string, number>> => {
    const rows = await DynamicFormSubmission.aggregate([
        { $match: { formularioId: new mongoose.Types.ObjectId(String(formularioId)) } },
        { $unwind: '$actividadesSeleccionadas' },
        {
            $group: {
                _id: {
                    campoId: '$actividadesSeleccionadas.campoId',
                    actividadId: '$actividadesSeleccionadas.actividadId'
                },
                count: { $sum: 1 }
            }
        }
    ]);
    const map = new Map<string, number>();
    for (const r of rows) {
        map.set(`${r._id.campoId}::${r._id.actividadId}`, r.count);
    }
    return map;
};

const normalizeAndValidateCampos = async (
    rawCampos: any[],
    existingFormId?: string,
    resetOccupancy = false
): Promise<ICampoFormulario[]> => {
    if (!Array.isArray(rawCampos)) return [];
    const occupancyMap =
        existingFormId && !resetOccupancy
            ? await getActivityOccupancyMap(existingFormId)
            : new Map<string, number>();

    return rawCampos.map((c: any) => {
        const tipo = c?.tipo || 'text';
        const campo: ICampoFormulario = {
            id: String(c?.id || crypto.randomBytes(4).toString('hex')),
            label: String(c?.label || '').trim(),
            tipo,
            placeholder: String(c?.placeholder || ''),
            requerido: Boolean(c?.requerido),
            opciones: Array.isArray(c?.opciones) ? c.opciones : [],
            actividades: [],
            multiple: Boolean(c?.multiple),
            mostrarEnQr: c?.mostrarEnQr !== false
        };

        if (tipo === 'actividad') {
            const rawActs = Array.isArray(c?.actividades) ? c.actividades : [];
            if (rawActs.length === 0) {
                throw new Error(
                    `El campo de actividad "${campo.label || 'sin nombre'}" debe tener al menos una actividad.`
                );
            }
            campo.actividades = rawActs.map((a: any) => {
                const nombre = String(a?.nombre || '').trim();
                if (!nombre) {
                    throw new Error(
                        `Todas las actividades en "${campo.label || 'Actividad'}" deben tener nombre.`
                    );
                }
                const actId = String(a?.id || crypto.randomBytes(4).toString('hex'));
                const rawLim = a?.limite;
                let limite: number | null = null;
                if (rawLim !== null && rawLim !== undefined && String(rawLim).trim() !== '') {
                    const parsed = Number(rawLim);
                    if (!Number.isInteger(parsed) || parsed < 1) {
                        throw new Error(
                            `El límite de la actividad "${nombre}" debe ser un número entero mayor o igual a 1.`
                        );
                    }
                    limite = parsed;
                }

                const ocupados = resetOccupancy
                    ? 0
                    : occupancyMap.get(`${campo.id}::${actId}`) || 0;

                if (limite !== null && ocupados > limite) {
                    throw new Error(
                        `No puedes bajar el límite de "${nombre}" a ${limite} porque ya hay ${ocupados} inscrito(s).`
                    );
                }

                return { id: actId, nombre, limite, ocupados };
            });
        }

        return campo;
    });
};

export const uploadFormAsset = async (req: AuthRequest, res: Response) => {
    try {
        const { image, folder } = req.body;
        if (!image || typeof image !== 'string') {
            return res.status(400).json({ message: 'Debe enviar una imagen válida' });
        }
        const url = await uploadImage(image, folder || 'mpoforms_assets');
        return res.json({ url });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al subir imagen', error: error.message });
    }
};

export const listForms = async (_req: AuthRequest, res: Response) => {
    try {
        const forms = await DynamicForm.find().sort({ createdAt: -1 }).lean();

        const stats = await DynamicFormSubmission.aggregate([
            {
                $group: {
                    _id: '$formularioId',
                    totalRegistros: { $sum: 1 },
                    totalRecaudado: { $sum: '$montoTotal' },
                    totalTickets: { $sum: { $size: '$tickets' } }
                }
            }
        ]);

        const statsMap = new Map<string, any>();
        stats.forEach((s) => statsMap.set(String(s._id), s));

        const enriched = forms.map((f) => {
            const st = statsMap.get(String(f._id));
            return {
                ...f,
                cuposInfo: computeQrCuposInfo(f),
                stats: {
                    totalRegistros: st?.totalRegistros || 0,
                    totalRecaudado: Number((st?.totalRecaudado || 0).toFixed(2)),
                    totalTickets: st?.totalTickets || 0
                }
            };
        });

        return res.json(enriched);
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al listar formularios', error: error.message });
    }
};

export const getFormById = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de formulario inválido' });
        }
        const form = await DynamicForm.findById(id).lean();
        if (!form) {
            return res.status(404).json({ message: 'Formulario no encontrado' });
        }
        return res.json({
            ...form,
            cuposInfo: computeQrCuposInfo(form)
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al obtener formulario', error: error.message });
    }
};

export const createForm = async (req: AuthRequest, res: Response) => {
    try {
        const {
            slug,
            titulo,
            organizador,
            slogan,
            descripcion,
            fechaEvento,
            lugarEvento,
            horarioEvento,
            imagenPortada,
            imagenFondo,
            colorAcento,
            campos,
            entradasConfig,
            pagoConfig,
            qrConfig,
            activo
        } = req.body;

        if (!titulo || !slug) {
            return res.status(400).json({ message: 'El título y el enlace (slug) son obligatorios' });
        }

        const normalizedSlug = normalizeSlug(slug);
        if (normalizedSlug.length < 3) {
            return res.status(400).json({ message: 'El slug debe tener al menos 3 caracteres válidos' });
        }

        const existing = await DynamicForm.findOne({ slug: normalizedSlug });
        if (existing) {
            return res.status(400).json({ message: `La URL '${normalizedSlug}' ya está en uso` });
        }

        let validatedQrConfig;
        let validatedCampos;
        try {
            validatedQrConfig = await normalizeAndValidateQrConfig(qrConfig);
            validatedCampos = await normalizeAndValidateCampos(campos);
        } catch (validationErr: any) {
            return res.status(400).json({ message: validationErr.message });
        }

        const portadaUrl = await resolveImageAsset(imagenPortada, 'mpoforms_portadas');
        const fondoUrl = await resolveImageAsset(imagenFondo, 'mpoforms_fondos');

        const form = new DynamicForm({
            slug: normalizedSlug,
            titulo,
            organizador: organizador || '',
            slogan: slogan || '',
            descripcion: descripcion || '',
            fechaEvento: fechaEvento || '',
            lugarEvento: lugarEvento || '',
            horarioEvento: horarioEvento || '',
            imagenPortada: portadaUrl,
            imagenFondo: fondoUrl,
            colorAcento: colorAcento || '#f59e0b',
            campos: validatedCampos,
            entradasConfig: entradasConfig || { habilitado: false, categorias: [] },
            pagoConfig: pagoConfig || { habilitado: false, metodos: [] },
            qrConfig: validatedQrConfig,
            activo: activo !== undefined ? Boolean(activo) : true,
            creadoPor: req.userId
        });

        await form.save();
        return res.status(201).json(form);
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al crear formulario', error: error.message });
    }
};

export const updateForm = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de formulario inválido' });
        }

        const existingForm = await DynamicForm.findById(id);
        if (!existingForm) {
            return res.status(404).json({ message: 'Formulario no encontrado' });
        }

        const updates: any = { ...req.body };

        if (updates.slug !== undefined) {
            const normalizedSlug = normalizeSlug(updates.slug);
            if (normalizedSlug.length < 3) {
                return res.status(400).json({ message: 'El slug debe tener al menos 3 caracteres válidos' });
            }
            const collision = await DynamicForm.findOne({
                slug: normalizedSlug,
                _id: { $ne: id }
            });
            if (collision) {
                return res.status(400).json({ message: `La URL '${normalizedSlug}' ya está en uso` });
            }
            updates.slug = normalizedSlug;
        }

        if (updates.qrConfig !== undefined) {
            try {
                updates.qrConfig = await normalizeAndValidateQrConfig(updates.qrConfig, id);
            } catch (qrErr: any) {
                return res.status(400).json({ message: qrErr.message });
            }
        }

        if (updates.campos !== undefined) {
            try {
                updates.campos = await normalizeAndValidateCampos(updates.campos, id);
            } catch (campoErr: any) {
                return res.status(400).json({ message: campoErr.message });
            }
        }

        if (updates.imagenPortada !== undefined) {
            updates.imagenPortada = await resolveImageAsset(updates.imagenPortada, 'mpoforms_portadas');
        }
        if (updates.imagenFondo !== undefined) {
            updates.imagenFondo = await resolveImageAsset(updates.imagenFondo, 'mpoforms_fondos');
        }

        const updated = await DynamicForm.findByIdAndUpdate(id, updates, { new: true });
        return res.json(updated);
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al actualizar formulario', error: error.message });
    }
};

export const duplicateForm = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de formulario inválido' });
        }

        const source = await DynamicForm.findById(id).lean();
        if (!source) {
            return res.status(404).json({ message: 'Formulario origen no encontrado' });
        }

        const titulo = typeof req.body.titulo === 'string' ? req.body.titulo.trim() : '';
        if (!titulo) {
            return res.status(400).json({ message: 'El título del nuevo formulario es obligatorio' });
        }

        const normalizedSlug = normalizeSlug(req.body.slug || titulo);
        if (normalizedSlug.length < 3) {
            return res.status(400).json({ message: 'El slug debe tener al menos 3 caracteres válidos' });
        }

        const existingSlug = await DynamicForm.findOne({ slug: normalizedSlug });
        if (existingSlug) {
            return res.status(400).json({ message: `La URL '${normalizedSlug}' ya está en uso` });
        }

        const organizador =
            req.body.organizador !== undefined
                ? String(req.body.organizador).trim()
                : source.organizador || '';

        let rawQrConfig: any = {
            habilitado: source.qrConfig?.habilitado ?? true,
            modo: source.qrConfig?.modo || 'individual',
            tituloPase: source.qrConfig?.tituloPase || 'Entrada Digital',
            rangoHabilitado: source.qrConfig?.rangoHabilitado ?? false
        };

        if (req.body.qrConfig) {
            rawQrConfig = {
                ...rawQrConfig,
                ...req.body.qrConfig
            };
        } else if (source.qrConfig?.rangoHabilitado) {
            const suggested = await suggestNextQrRange();
            rawQrConfig.rangoHabilitado = true;
            rawQrConfig.numeroMin = suggested.numeroMin;
            rawQrConfig.numeroMax = suggested.numeroMax;
        }

        let validatedQrConfig;
        let clonedCampos;
        try {
            validatedQrConfig = await normalizeAndValidateQrConfig(rawQrConfig);
            clonedCampos = await normalizeAndValidateCampos(source.campos || [], undefined, true);
        } catch (qrErr: any) {
            return res.status(400).json({ message: qrErr.message });
        }

        const duplicated = new DynamicForm({
            slug: normalizedSlug,
            titulo,
            organizador,
            slogan: source.slogan || '',
            descripcion: source.descripcion || '',
            fechaEvento: source.fechaEvento || '',
            lugarEvento: source.lugarEvento || '',
            horarioEvento: source.horarioEvento || '',
            imagenPortada: source.imagenPortada || '',
            imagenFondo: source.imagenFondo || '',
            colorAcento: source.colorAcento || '#f59e0b',
            campos: clonedCampos,
            entradasConfig: source.entradasConfig || { habilitado: false, categorias: [] },
            pagoConfig: source.pagoConfig || { habilitado: false, metodos: [] },
            qrConfig: validatedQrConfig,
            activo: req.body.activo !== undefined ? Boolean(req.body.activo) : source.activo,
            creadoPor: req.userId
        });

        await duplicated.save();
        return res.status(201).json({
            ...duplicated.toObject(),
            cuposInfo: computeQrCuposInfo(duplicated)
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al duplicar formulario', error: error.message });
    }
};

export const deleteForm = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de formulario inválido' });
        }

        const deleted = await DynamicForm.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ message: 'Formulario no encontrado' });
        }
        await DynamicFormSubmission.deleteMany({ formularioId: id });
        return res.json({ message: 'Formulario y registros eliminados correctamente' });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al eliminar formulario', error: error.message });
    }
};

export const getPublicFormBySlug = async (req: Request, res: Response) => {
    try {
        const slug = normalizeSlug(req.params.slug);
        const form = await DynamicForm.findOne({ slug, activo: true }).lean();
        if (!form) {
            return res.status(404).json({ message: 'Formulario no encontrado o inactivo' });
        }
        return res.json({
            ...form,
            cuposInfo: computeQrCuposInfo(form)
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al cargar el formulario', error: error.message });
    }
};

const isAgeFieldLabel = (label: string = ''): boolean => /\bedad\b/i.test(label);
const isGuardianFieldLabel = (label: string = ''): boolean => /acudiente|responsable|tutor/i.test(label);

const processDynamicFields = async (
    form: IDynamicForm,
    rawDatos: Record<string, any>
): Promise<{
    datosProcesados: Record<string, any>;
    datosResumen: IDatoRespuesta[];
    actividadesSeleccionadas: IActividadSeleccionada[];
}> => {
    const datosProcesados: Record<string, any> = {};
    const datosResumen: IDatoRespuesta[] = [];
    const actividadesSeleccionadas: IActividadSeleccionada[] = [];

    const ageField = form.campos.find((c) => isAgeFieldLabel(c.label));
    const rawAgeValue = ageField ? (rawDatos[ageField.id] ?? rawDatos[ageField.label]) : undefined;
    const parsedAge =
        rawAgeValue !== undefined && rawAgeValue !== null && String(rawAgeValue).trim() !== ''
            ? Number(rawAgeValue)
            : NaN;
    const isMinorOrEqual19 = Boolean(ageField && !Number.isNaN(parsedAge) && parsedAge <= 19);
    const hasGuardianField = form.campos.some((c) => isGuardianFieldLabel(c.label));

    for (const campo of form.campos) {
        let valor = rawDatos[campo.id] ?? rawDatos[campo.label];
        const isGuardianField = isGuardianFieldLabel(campo.label);

        const isFieldRequired =
            ageField && isGuardianField ? isMinorOrEqual19 : campo.requerido;

        if (campo.tipo === 'actividad') {
            const rawArr = Array.isArray(valor)
                ? valor
                : valor !== undefined && valor !== null && String(valor).trim() !== ''
                  ? [valor]
                  : [];
            const selectedKeys = Array.from(
                new Set(rawArr.map((v) => String(v).trim()).filter(Boolean))
            );

            if (isFieldRequired && selectedKeys.length === 0) {
                throw new Error(`Debes seleccionar una actividad en "${campo.label}".`);
            }
            if (!campo.multiple && selectedKeys.length > 1) {
                throw new Error(`Solo puedes seleccionar una actividad en "${campo.label}".`);
            }

            const actividadesList = campo.actividades || [];
            const matched = selectedKeys.map((key) => {
                const found = actividadesList.find((a) => a.id === key || a.nombre === key);
                if (!found) {
                    throw new Error(`Actividad no válida en "${campo.label}".`);
                }
                if (typeof found.limite === 'number' && (found.ocupados || 0) >= found.limite) {
                    throw new Error(
                        `La actividad "${found.nombre}" ya alcanzó su límite de ${found.limite} cupos.`
                    );
                }
                return found;
            });

            for (const act of matched) {
                actividadesSeleccionadas.push({
                    campoId: campo.id,
                    actividadId: act.id,
                    nombre: act.nombre
                });
            }

            const cleanValue = matched.map((a) => a.nombre).join(', ');
            datosProcesados[campo.id] = cleanValue;
            datosResumen.push({
                campoId: campo.id,
                label: campo.label,
                tipo: campo.tipo,
                valor: cleanValue,
                mostrarEnQr: campo.mostrarEnQr !== false
            });
            continue;
        }

        if (isFieldRequired && isMissingRequiredValue(campo.tipo, valor)) {
            if (isGuardianField && isMinorOrEqual19) {
                throw new Error('Al tener 19 años o menos, el número del acudiente es obligatorio.');
            }
            throw new Error(`El campo "${campo.label}" es obligatorio.`);
        }

        if (ageField && isGuardianField && !isMinorOrEqual19) {
            valor = '';
        }

        if (campo.tipo === 'file' && typeof valor === 'string' && valor.startsWith('data:')) {
            valor = await uploadImage(valor, 'mpoforms_uploads');
        }

        const cleanValue = valor !== undefined && valor !== null ? valor : '';
        datosProcesados[campo.id] = cleanValue;
        datosResumen.push({
            campoId: campo.id,
            label: campo.label,
            tipo: campo.tipo,
            valor: cleanValue,
            mostrarEnQr: campo.mostrarEnQr !== false
        });
    }

    if (isMinorOrEqual19 && !hasGuardianField) {
        const fallbackGuardian = rawDatos.telefonoAcudiente;
        if (isMissingRequiredValue('tel', fallbackGuardian)) {
            throw new Error('Al tener 19 años o menos, debes ingresar el número del acudiente.');
        }
        const cleanGuardian = String(fallbackGuardian).trim();
        datosProcesados.telefonoAcudiente = cleanGuardian;
        datosResumen.push({
            campoId: 'telefonoAcudiente',
            label: 'Número del acudiente',
            tipo: 'tel',
            valor: cleanGuardian,
            mostrarEnQr: true
        });
    }

    return { datosProcesados, datosResumen, actividadesSeleccionadas };
};

const processTicketSelection = (
    form: IDynamicForm,
    rawEntradas: Record<string, number> = {}
): { entradas: IEntradaSeleccionada[]; montoTotal: number; totalTickets: number } => {
    if (!form.entradasConfig?.habilitado) {
        return { entradas: [], montoTotal: 0, totalTickets: 0 };
    }

    const entradas: IEntradaSeleccionada[] = [];
    let montoTotal = 0;
    let totalTickets = 0;
    let hasUnlockedCategory = false;

    for (const cat of form.entradasConfig.categorias || []) {
        const isLocked = cat.bloqueado || cat.precio === null || cat.precio === undefined;
        if (!isLocked) {
            hasUnlockedCategory = true;
        }

        const requestedQty = Number(rawEntradas[cat.id] ?? 0);
        const maxQty = cat.maxPorCompra || 50;
        const cantidad = isLocked
            ? 0
            : Math.max(0, Math.min(maxQty, Number.isFinite(requestedQty) ? Math.floor(requestedQty) : 0));

        const precioUnitario = isLocked ? 0 : Number(cat.precio || 0);
        const subtotal = Number((cantidad * precioUnitario).toFixed(2));

        entradas.push({
            categoriaId: cat.id,
            nombre: cat.nombre,
            cantidad,
            precioUnitario,
            subtotal
        });

        montoTotal = Number((montoTotal + subtotal).toFixed(2));
        totalTickets += cantidad;
    }

    if (hasUnlockedCategory && totalTickets === 0) {
        throw new Error('Debes seleccionar al menos una entrada para continuar.');
    }

    return { entradas, montoTotal, totalTickets };
};

const countTicketsNeeded = (form: IDynamicForm, totalTickets: number): number => {
    if (!form.qrConfig?.habilitado) {
        return 0;
    }
    if (form.entradasConfig?.habilitado && totalTickets > 0) {
        return form.qrConfig.modo === 'unico' ? 1 : totalTickets;
    }
    return 1;
};

const buildIndividualTickets = (
    form: IDynamicForm,
    codigoCompra: string,
    entradas: IEntradaSeleccionada[],
    totalTickets: number,
    startNumeroQr: number | null = null
): ITicketQr[] => {
    if (!form.qrConfig?.habilitado) {
        return [];
    }

    const tickets: ITicketQr[] = [];
    let qrOffset = 0;
    const nextNumeroQr = () => {
        if (startNumeroQr === null) return undefined;
        const val = startNumeroQr + qrOffset;
        qrOffset++;
        return val;
    };

    if (form.entradasConfig?.habilitado && totalTickets > 0) {
        if (form.qrConfig.modo === 'unico') {
            tickets.push({
                codigo: `${codigoCompra}-01`,
                numeroQr: nextNumeroQr(),
                categoriaNombre: `${totalTickets} entrada(s)`,
                numero: 1,
                totalEnCompra: 1,
                usado: false
            });
            return tickets;
        }

        let seq = 1;
        for (const ent of entradas) {
            for (let i = 0; i < ent.cantidad; i++) {
                tickets.push({
                    codigo: `${codigoCompra}-${String(seq).padStart(2, '0')}`,
                    numeroQr: nextNumeroQr(),
                    categoriaNombre: ent.nombre,
                    numero: seq,
                    totalEnCompra: totalTickets,
                    usado: false
                });
                seq++;
            }
        }
        return tickets;
    }

    tickets.push({
        codigo: `${codigoCompra}-01`,
        numeroQr: nextNumeroQr(),
        categoriaNombre: form.qrConfig.tituloPase || 'Pase Digital',
        numero: 1,
        totalEnCompra: 1,
        usado: false
    });
    return tickets;
};

export const submitPublicForm = async (req: Request, res: Response) => {
    try {
        const slug = normalizeSlug(req.params.slug);
        const form = await DynamicForm.findOne({ slug, activo: true });
        if (!form) {
            return res.status(404).json({ message: 'Formulario no encontrado o inactivo' });
        }

        const { datos = {}, entradas: rawEntradas = {}, pago = {} } = req.body;

        let processedFields;
        let processedTickets;
        try {
            processedFields = await processDynamicFields(form, datos);
            processedTickets = processTicketSelection(form, rawEntradas);
        } catch (validationErr: any) {
            return res.status(400).json({ message: validationErr.message });
        }

        let metodoNombre = '';
        let comprobanteUrl = '';

        if (form.pagoConfig?.habilitado) {
            const metodoConfig = form.pagoConfig.metodos.find(
                (m) => m.id === pago.metodo || m.nombre === pago.metodo
            );
            if (!metodoConfig) {
                return res.status(400).json({ message: 'Selecciona un método de pago válido.' });
            }
            metodoNombre = metodoConfig.nombre;

            if (pago.comprobante && typeof pago.comprobante === 'string') {
                comprobanteUrl = (await uploadImage(pago.comprobante, 'mpoforms_comprobantes')) || '';
            }

            if (metodoConfig.requiereComprobante && !comprobanteUrl) {
                return res.status(400).json({
                    message: `El comprobante de pago es obligatorio para ${metodoConfig.nombre}.`
                });
            }
        }

        const reservedActivities: IActividadSeleccionada[] = [];
        const rollbackActivities = async () => {
            for (const act of reservedActivities) {
                await DynamicForm.updateOne(
                    { _id: form._id },
                    { $inc: { 'campos.$[c].actividades.$[a].ocupados': -1 } },
                    { arrayFilters: [{ 'c.id': act.campoId }, { 'a.id': act.actividadId }] }
                ).catch(() => {});
            }
        };

        for (const selected of processedFields.actividadesSeleccionadas) {
            const campoDef = form.campos.find((c) => c.id === selected.campoId);
            const actDef = campoDef?.actividades?.find((a) => a.id === selected.actividadId);
            const actMatch: Record<string, any> = { id: selected.actividadId };
            if (typeof actDef?.limite === 'number') {
                actMatch.$or = [
                    { ocupados: { $lt: actDef.limite } },
                    { ocupados: null },
                    { ocupados: { $exists: false } }
                ];
            }

            const actUpdated = await DynamicForm.findOneAndUpdate(
                {
                    _id: form._id,
                    activo: true,
                    campos: {
                        $elemMatch: {
                            id: selected.campoId,
                            actividades: { $elemMatch: actMatch }
                        }
                    }
                },
                { $inc: { 'campos.$[c].actividades.$[a].ocupados': 1 } },
                {
                    new: true,
                    arrayFilters: [{ 'c.id': selected.campoId }, { 'a.id': selected.actividadId }]
                }
            );

            if (!actUpdated) {
                await rollbackActivities();
                return res.status(409).json({
                    message: `La actividad "${selected.nombre}" ya alcanzó su límite máximo de cupos.`
                });
            }

            reservedActivities.push(selected);
        }

        const ticketsCountNeeded = countTicketsNeeded(form, processedTickets.totalTickets);
        let startNumeroQr: number | null = null;
        let reservedQrCount = 0;
        let updatedFormAfterReserve: IDynamicForm | null = null;

        if (
            form.qrConfig?.habilitado &&
            form.qrConfig?.rangoHabilitado &&
            typeof form.qrConfig.numeroMin === 'number' &&
            typeof form.qrConfig.numeroMax === 'number' &&
            ticketsCountNeeded > 0
        ) {
            const { numeroMin, numeroMax } = form.qrConfig;
            if (typeof form.qrConfig.ultimoNumero !== 'number') {
                const { maxIssued } = await getIssuedQrBounds(form._id as mongoose.Types.ObjectId);
                const baseline = maxIssued !== null ? maxIssued : numeroMin - 1;
                await DynamicForm.updateOne(
                    { _id: form._id, 'qrConfig.ultimoNumero': null },
                    { $set: { 'qrConfig.ultimoNumero': baseline } }
                );
            }

            updatedFormAfterReserve = await DynamicForm.findOneAndUpdate(
                {
                    _id: form._id,
                    activo: true,
                    'qrConfig.rangoHabilitado': true,
                    'qrConfig.ultimoNumero': { $lte: numeroMax - ticketsCountNeeded }
                },
                {
                    $inc: { 'qrConfig.ultimoNumero': ticketsCountNeeded }
                },
                { new: true }
            );

            if (!updatedFormAfterReserve) {
                await rollbackActivities();
                const latestForm = await DynamicForm.findById(form._id).lean();
                const cupos = latestForm ? computeQrCuposInfo(latestForm) : null;
                const disponibles = cupos?.disponibles ?? 0;
                return res.status(409).json({
                    message:
                        disponibles <= 0
                            ? 'Este formulario alcanzó el límite máximo de entradas (cupo completo).'
                            : `Solo quedan ${disponibles} entrada(s) disponible(s) en este formulario.`
                });
            }

            startNumeroQr =
                (updatedFormAfterReserve.qrConfig.ultimoNumero as number) - ticketsCountNeeded + 1;
            reservedQrCount = ticketsCountNeeded;
        }

        const prefix = form.slug.replace(/[^a-z0-9]/gi, '').slice(0, 4) || 'MPO';
        const codigoCompra = generateUniqueCode(prefix);

        const tickets = buildIndividualTickets(
            form,
            codigoCompra,
            processedTickets.entradas,
            processedTickets.totalTickets,
            startNumeroQr
        );

        const submission = new DynamicFormSubmission({
            formularioId: form._id,
            slug: form.slug,
            codigoCompra,
            datos: processedFields.datosProcesados,
            datosResumen: processedFields.datosResumen,
            actividadesSeleccionadas: processedFields.actividadesSeleccionadas,
            entradas: processedTickets.entradas,
            montoTotal: processedTickets.montoTotal,
            pago: {
                metodo: metodoNombre,
                comprobanteUrl
            },
            tickets
        });

        try {
            await submission.save();
        } catch (saveErr) {
            await rollbackActivities();
            if (reservedQrCount > 0) {
                await DynamicForm.updateOne(
                    { _id: form._id },
                    { $inc: { 'qrConfig.ultimoNumero': -reservedQrCount } }
                ).catch(() => {});
            }
            throw saveErr;
        }

        return res.status(201).json({
            message: 'Registro completado exitosamente',
            codigoCompra: submission.codigoCompra,
            montoTotal: submission.montoTotal,
            entradas: submission.entradas,
            pago: submission.pago,
            tickets: submission.tickets,
            datosResumen: submission.datosResumen,
            cuposInfo: computeQrCuposInfo(updatedFormAfterReserve || form),
            formulario: {
                titulo: form.titulo,
                organizador: form.organizador,
                fechaEvento: form.fechaEvento,
                lugarEvento: form.lugarEvento,
                horarioEvento: form.horarioEvento,
                qrHabilitado: form.qrConfig?.habilitado ?? true
            }
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al enviar el formulario', error: error.message });
    }
};

export const getPublicPassByCode = async (req: Request, res: Response) => {
    try {
        const codigoCompra = (req.params.codigoCompra || '').trim().toUpperCase();
        const submission = await DynamicFormSubmission.findOne({ codigoCompra })
            .populate('formularioId', 'titulo organizador slogan fechaEvento lugarEvento horarioEvento imagenPortada qrConfig')
            .lean();

        if (!submission) {
            return res.status(404).json({ message: 'Pase de confirmación no encontrado' });
        }

        return res.json({
            codigoCompra: submission.codigoCompra,
            montoTotal: submission.montoTotal,
            entradas: submission.entradas,
            pago: { metodo: submission.pago?.metodo || '' },
            tickets: submission.tickets,
            datosResumen: submission.datosResumen.filter((d) => d.mostrarEnQr),
            formulario: submission.formularioId,
            createdAt: submission.createdAt
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al consultar pase', error: error.message });
    }
};

export const getPublicTicketByCode = async (req: Request, res: Response) => {
    try {
        const codigo = (req.params.codigo || '').trim().toUpperCase();
        const submission = await DynamicFormSubmission.findOne({ 'tickets.codigo': codigo })
            .populate(
                'formularioId',
                'titulo organizador slogan fechaEvento lugarEvento horarioEvento imagenPortada imagenFondo colorAcento'
            )
            .lean();

        if (!submission) {
            return res.status(404).json({ message: 'Código QR no válido o no encontrado' });
        }

        const ticket = submission.tickets.find((t) => t.codigo === codigo);
        const ticketsUsados = submission.tickets.filter((t) => t.usado).length;

        return res.json({
            ticket,
            formulario: submission.formularioId,
            submission: {
                _id: submission._id,
                codigoCompra: submission.codigoCompra,
                createdAt: submission.createdAt,
                datosResumen: submission.datosResumen.filter((d) => d.mostrarEnQr),
                entradas: submission.entradas,
                montoTotal: submission.montoTotal,
                pago: { metodo: submission.pago?.metodo || '' },
                ticketsResumen: {
                    total: submission.tickets.length,
                    usados: ticketsUsados,
                    pendientes: submission.tickets.length - ticketsUsados
                }
            }
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al consultar resultado del QR', error: error.message });
    }
};

export const listSubmissionsByForm = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de formulario inválido' });
        }

        const form = await DynamicForm.findById(id).lean();
        if (!form) {
            return res.status(404).json({ message: 'Formulario no encontrado' });
        }

        const submissions = await DynamicFormSubmission.find({ formularioId: id })
            .sort({ createdAt: -1 })
            .lean();

        return res.json({ formulario: form, submissions });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al obtener registros', error: error.message });
    }
};

export const deleteSubmission = async (req: AuthRequest, res: Response) => {
    try {
        const { submissionId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(submissionId)) {
            return res.status(400).json({ message: 'ID de registro inválido' });
        }

        const deleted = await DynamicFormSubmission.findByIdAndDelete(submissionId);
        if (!deleted) {
            return res.status(404).json({ message: 'Registro no encontrado' });
        }

        const parentForm = await DynamicForm.findById(deleted.formularioId).lean();
        if (
            parentForm?.qrConfig?.rangoHabilitado &&
            typeof parentForm.qrConfig.numeroMin === 'number'
        ) {
            const { maxIssued } = await getIssuedQrBounds(deleted.formularioId);
            const nextUltimo =
                maxIssued !== null ? maxIssued : parentForm.qrConfig.numeroMin - 1;
            await DynamicForm.updateOne(
                { _id: deleted.formularioId },
                { $set: { 'qrConfig.ultimoNumero': nextUltimo } }
            );
        }

        if (parentForm && deleted.actividadesSeleccionadas?.length) {
            const occupancyMap = await getActivityOccupancyMap(deleted.formularioId);
            const syncedCampos = (parentForm.campos || []).map((c) => {
                if (c.tipo !== 'actividad' || !c.actividades?.length) return c;
                return {
                    ...c,
                    actividades: c.actividades.map((a) => ({
                        ...a,
                        ocupados: occupancyMap.get(`${c.id}::${a.id}`) || 0
                    }))
                };
            });
            await DynamicForm.updateOne(
                { _id: deleted.formularioId },
                { $set: { campos: syncedCampos } }
            );
        }

        return res.json({ message: 'Registro eliminado' });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al eliminar registro', error: error.message });
    }
};

export const inspectTicketQr = async (req: AuthRequest, res: Response) => {
    try {
        const codigo = (req.params.codigo || '').trim().toUpperCase();
        const submission = await DynamicFormSubmission.findOne({ 'tickets.codigo': codigo })
            .populate('formularioId', 'titulo organizador slogan fechaEvento lugarEvento horarioEvento imagenPortada')
            .lean();

        if (!submission) {
            return res.status(404).json({ message: 'Código QR no válido o no encontrado' });
        }

        const ticket = submission.tickets.find((t) => t.codigo === codigo);
        const ticketsUsados = submission.tickets.filter((t) => t.usado).length;

        return res.json({
            ticket,
            formulario: submission.formularioId,
            submission: {
                _id: submission._id,
                codigoCompra: submission.codigoCompra,
                createdAt: submission.createdAt,
                datosResumen: submission.datosResumen,
                entradas: submission.entradas,
                montoTotal: submission.montoTotal,
                pago: submission.pago,
                ticketsResumen: {
                    total: submission.tickets.length,
                    usados: ticketsUsados,
                    pendientes: submission.tickets.length - ticketsUsados
                }
            }
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al consultar QR', error: error.message });
    }
};

export const confirmTicketQr = async (req: AuthRequest, res: Response) => {
    try {
        const codigo = (req.params.codigo || '').trim().toUpperCase();
        const user = req.userId ? await User.findById(req.userId).select('nombre email').lean() : null;
        const validadoPorNombre = user?.nombre || user?.email || 'Staff';

        const updated = await DynamicFormSubmission.findOneAndUpdate(
            { tickets: { $elemMatch: { codigo, usado: false } } },
            {
                $set: {
                    'tickets.$.usado': true,
                    'tickets.$.fechaUso': new Date(),
                    'tickets.$.validadoPor': req.userId,
                    'tickets.$.validadoPorNombre': validadoPorNombre
                }
            },
            { new: true }
        )
            .populate('formularioId', 'titulo organizador fechaEvento lugarEvento horarioEvento')
            .lean();

        if (!updated) {
            const existing = await DynamicFormSubmission.findOne({ 'tickets.codigo': codigo }).lean();
            if (existing) {
                const usedTicket = existing.tickets.find((t) => t.codigo === codigo);
                return res.status(409).json({
                    message: 'Este código QR ya fue utilizado anteriormente.',
                    yaUsado: true,
                    ticket: usedTicket
                });
            }
            return res.status(404).json({ message: 'Código QR no válido o no encontrado' });
        }

        const validatedTicket = updated.tickets.find((t) => t.codigo === codigo);
        const ticketsUsados = updated.tickets.filter((t) => t.usado).length;

        return res.json({
            message: 'Entrada validada correctamente',
            ticket: validatedTicket,
            ticketsResumen: {
                total: updated.tickets.length,
                usados: ticketsUsados,
                pendientes: updated.tickets.length - ticketsUsados
            }
        });
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al validar QR', error: error.message });
    }
};
