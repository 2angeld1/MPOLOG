import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import DynamicForm, { IDynamicForm } from '../models/DynamicForm';
import DynamicFormSubmission, {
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
        const form = await DynamicForm.findById(id);
        if (!form) {
            return res.status(404).json({ message: 'Formulario no encontrado' });
        }
        return res.json(form);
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
            campos: Array.isArray(campos) ? campos : [],
            entradasConfig: entradasConfig || { habilitado: false, categorias: [] },
            pagoConfig: pagoConfig || { habilitado: false, metodos: [] },
            qrConfig: qrConfig || { habilitado: true, modo: 'individual' },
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
        return res.json(form);
    } catch (error: any) {
        return res.status(500).json({ message: 'Error al cargar el formulario', error: error.message });
    }
};

const isAgeFieldLabel = (label: string = ''): boolean => /\bedad\b/i.test(label);
const isGuardianFieldLabel = (label: string = ''): boolean => /acudiente|responsable|tutor/i.test(label);

const processDynamicFields = async (
    form: IDynamicForm,
    rawDatos: Record<string, any>
): Promise<{ datosProcesados: Record<string, any>; datosResumen: IDatoRespuesta[] }> => {
    const datosProcesados: Record<string, any> = {};
    const datosResumen: IDatoRespuesta[] = [];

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

    return { datosProcesados, datosResumen };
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

const buildIndividualTickets = (
    form: IDynamicForm,
    codigoCompra: string,
    entradas: IEntradaSeleccionada[],
    totalTickets: number
): ITicketQr[] => {
    if (!form.qrConfig?.habilitado) {
        return [];
    }

    const tickets: ITicketQr[] = [];

    if (form.entradasConfig?.habilitado && totalTickets > 0) {
        if (form.qrConfig.modo === 'unico') {
            tickets.push({
                codigo: `${codigoCompra}-01`,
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

        const prefix = form.slug.replace(/[^a-z0-9]/gi, '').slice(0, 4) || 'MPO';
        const codigoCompra = generateUniqueCode(prefix);

        const tickets = buildIndividualTickets(
            form,
            codigoCompra,
            processedTickets.entradas,
            processedTickets.totalTickets
        );

        const submission = new DynamicFormSubmission({
            formularioId: form._id,
            slug: form.slug,
            codigoCompra,
            datos: processedFields.datosProcesados,
            datosResumen: processedFields.datosResumen,
            entradas: processedTickets.entradas,
            montoTotal: processedTickets.montoTotal,
            pago: {
                metodo: metodoNombre,
                comprobanteUrl
            },
            tickets
        });

        await submission.save();

        return res.status(201).json({
            message: 'Registro completado exitosamente',
            codigoCompra: submission.codigoCompra,
            montoTotal: submission.montoTotal,
            entradas: submission.entradas,
            pago: submission.pago,
            tickets: submission.tickets,
            datosResumen: submission.datosResumen,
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
