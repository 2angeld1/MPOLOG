import { Request, Response } from 'express';
import PersonaDetallada from '../models/PersonaDetallada';
import { uploadImage } from '../utils/imageUpload';

export const crearPersonaDetallada = async (req: Request, res: Response) => {
    try {
        const { nombre, apellido, telefono, sexo, departamento, edad, escuela, tipoSangre, nombrePadres, correo, tallaSueter, grupo, adultoResponsable, direccion, alergiasMedicamentos, foto, ministerio, asistenciaFamilia, miembrosFamilia, necesitaTransporte, metodoPago, montoPago, comprobantePago, esComandante } = req.body;
        const userId = (req as any).userId;

        // Subir foto o comprobante a Cloudinary si existe
        const fotoUrl = await uploadImage(foto, 'kids_profiles');
        const comprobanteUrl = await uploadImage(comprobantePago, 'comprobantes_pago');

        const persona = new PersonaDetallada({
            nombre,
            apellido,
            telefono,
            sexo,
            edad,
            escuela,
            tipoSangre,
            nombrePadres,
            correo,
            tallaSueter,
            grupo,
            adultoResponsable,
            direccion,
            alergiasMedicamentos,
            departamento: departamento || 'Teen',
            usuario: userId,
            foto: fotoUrl,
            ministerio,
            asistenciaFamilia,
            miembrosFamilia,
            necesitaTransporte,
            metodoPago,
            montoPago,
            comprobantePago: comprobanteUrl,
            esComandante: !!esComandante
        });

        await persona.save();
        res.status(201).json(persona);
    } catch (error: any) {
        res.status(500).json({ message: 'Error al crear el registro', error: error.message });
    }
};

const normalizeText = (str: string = '') => 
    str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const processPagos = async (
    pagosInput?: any[],
    montoPago?: number,
    comprobantePago?: string,
    metodoPago?: string,
    costoTotalInput?: number
) => {
    let pagosList: any[] = [];
    if (Array.isArray(pagosInput) && pagosInput.length > 0) {
        for (const p of pagosInput) {
            let compUrl = p.comprobante;
            if (compUrl && (compUrl.startsWith('data:image') || compUrl.startsWith('data:application/pdf'))) {
                compUrl = await uploadImage(compUrl, 'comprobantes_pago');
            }
            pagosList.push({
                monto: parseFloat(p.monto) || 0,
                metodo: p.metodo || metodoPago || 'Yappy',
                comprobante: compUrl || undefined,
                fecha: p.fecha ? new Date(p.fecha) : new Date(),
                nota: p.nota || ''
            });
        }
    } else if (montoPago !== undefined && montoPago !== null && !isNaN(Number(montoPago)) && Number(montoPago) > 0) {
        const compUrl = await uploadImage(comprobantePago, 'comprobantes_pago');
        pagosList.push({
            monto: parseFloat(String(montoPago)) || 0,
            metodo: metodoPago || 'Yappy',
            comprobante: compUrl || undefined,
            fecha: new Date(),
            nota: 'Pago inicial'
        });
    }

    const costo = (costoTotalInput !== undefined && costoTotalInput !== null && !isNaN(Number(costoTotalInput)))
        ? Number(costoTotalInput)
        : 30;

    const totalPagado = pagosList.reduce((acc, curr) => acc + (curr.monto || 0), 0);
    const saldo = Math.max(0, costo - totalPagado);

    return {
        pagos: pagosList,
        costoTotal: costo,
        saldoPendiente: saldo,
        totalPagado
    };
};

export const crearPersonaPublico = async (req: Request, res: Response) => {
    try {
        const { nombre, apellido, telefono, sexo, departamento, edad, escuela, tipoSangre, nombrePadres, correo, tallaSueter, grupo, adultoResponsable, direccion, alergiasMedicamentos, foto, ministerio, asistenciaFamilia, miembrosFamilia, necesitaTransporte, metodoPago, montoPago, comprobantePago, esComandante, costoTotal, pagos } = req.body;

        // Validar cupos para Convención / Juegos
        const deptNorm = normalizeText(departamento || '');
        if (deptNorm.includes('conv') || deptNorm.includes('juego')) {
            const juegoNorm = normalizeText((grupo || '') + ' ' + (ministerio || ''));
            if (juegoNorm.includes('vol')) {
                const count = await PersonaDetallada.countDocuments({
                    departamento: { $in: ['Convencion', 'Convención', 'Juegos'] },
                    $or: [
                        { grupo: { $regex: /v[oó]l/i } },
                        { ministerio: { $regex: /v[oó]l/i } }
                    ]
                });
                if (count >= 24) {
                    return res.status(400).json({ message: 'Los cupos para el torneo de Vóleibol están agotados (24/24).' });
                }
            } else if (juegoNorm.includes('fut')) {
                const count = await PersonaDetallada.countDocuments({
                    departamento: { $in: ['Convencion', 'Convención', 'Juegos'] },
                    $or: [
                        { grupo: { $regex: /f[uú]t/i } },
                        { ministerio: { $regex: /f[uú]t/i } }
                    ]
                });
                if (count >= 25) {
                    return res.status(400).json({ message: 'Los cupos para el torneo de Fútbol están agotados (25/25).' });
                }
            } else if (juegoNorm.includes('ping') || juegoNorm.includes('pong')) {
                const count = await PersonaDetallada.countDocuments({
                    departamento: { $in: ['Convencion', 'Convención', 'Juegos'] },
                    $or: [
                        { grupo: { $regex: /ping|pong/i } },
                        { ministerio: { $regex: /ping|pong/i } }
                    ]
                });
                if (count >= 25) {
                    return res.status(400).json({ message: 'Los cupos para el torneo de Ping Pong están agotados (25/25).' });
                }
            }
        }

        // Subir foto o comprobante a Cloudinary si existe
        const fotoUrl = await uploadImage(foto, 'kids_profiles');
        const comprobanteUrl = await uploadImage(comprobantePago, 'comprobantes_pago');

        const pagosProcesados = await processPagos(pagos, montoPago, comprobanteUrl || comprobantePago, metodoPago, costoTotal);

        const persona = new PersonaDetallada({
            nombre,
            apellido,
            telefono,
            sexo,
            edad,
            escuela,
            tipoSangre,
            nombrePadres,
            correo,
            tallaSueter,
            grupo,
            adultoResponsable,
            direccion,
            alergiasMedicamentos,
            departamento: departamento || 'Campamento 2026',
            foto: fotoUrl,
            ministerio,
            asistenciaFamilia,
            miembrosFamilia,
            necesitaTransporte,
            metodoPago,
            montoPago: pagosProcesados.totalPagado > 0 ? pagosProcesados.totalPagado : montoPago,
            comprobantePago: comprobanteUrl || (pagosProcesados.pagos[0]?.comprobante),
            costoTotal: pagosProcesados.costoTotal,
            saldoPendiente: pagosProcesados.saldoPendiente,
            pagos: pagosProcesados.pagos,
            esComandante: !!esComandante
        });

        await persona.save();
        res.status(201).json(persona);
    } catch (error: any) {
        res.status(500).json({ message: 'Error al crear el registro público', error: error.message });
    }
};

export const obtenerPersonasDetalladas = async (req: Request, res: Response) => {
    try {
        const { departamento } = req.query;
        const filtro: any = {};
        if (departamento) filtro.departamento = departamento;

        const personas = await PersonaDetallada.find(filtro).sort({ nombre: 1 });
        res.json(personas);
    } catch (error: any) {
        res.status(500).json({ message: 'Error al obtener registros', error: error.message });
    }
};

export const actualizarPersonaDetallada = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { nombre, apellido, telefono, sexo, departamento, edad, escuela, tipoSangre, nombrePadres, correo, tallaSueter, grupo, adultoResponsable, direccion, alergiasMedicamentos, foto, ministerio, asistenciaFamilia, miembrosFamilia, necesitaTransporte, metodoPago, montoPago, comprobantePago, esComandante } = req.body;

        // Subir foto y/o comprobante a Cloudinary si existe (base64)
        const fotoUrl = await uploadImage(foto, 'kids_profiles');
        const comprobanteUrl = await uploadImage(comprobantePago, 'comprobantes_pago');

        const persona = await PersonaDetallada.findByIdAndUpdate(
            id,
            { nombre, apellido, telefono, sexo, departamento, edad, escuela, tipoSangre, nombrePadres, correo, tallaSueter, grupo, adultoResponsable, direccion, alergiasMedicamentos, foto: fotoUrl, ministerio, asistenciaFamilia, miembrosFamilia, necesitaTransporte, metodoPago, montoPago, comprobantePago: comprobanteUrl, esComandante: esComandante !== undefined ? !!esComandante : undefined },
            { new: true }
        );

        if (!persona) return res.status(404).json({ message: 'Registro no encontrado' });
        res.json(persona);
    } catch (error: any) {
        res.status(500).json({ message: 'Error al actualizar', error: error.message });
    }
};

export const eliminarPersonaDetallada = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        await PersonaDetallada.findByIdAndDelete(id);
        res.json({ message: 'Registro eliminado' });
    } catch (error: any) {
        res.status(500).json({ message: 'Error al eliminar', error: error.message });
    }
};

export const actualizarPersonaPublico = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { nombre, apellido, telefono, sexo, departamento, edad, escuela, tipoSangre, nombrePadres, correo, tallaSueter, grupo, adultoResponsable, direccion, alergiasMedicamentos, foto, ministerio, asistenciaFamilia, miembrosFamilia, necesitaTransporte, metodoPago, montoPago, comprobantePago, esComandante, costoTotal, pagos } = req.body;

        // Subir foto y/o comprobante a Cloudinary si existe (base64)
        const fotoUrl = await uploadImage(foto, 'kids_profiles');
        const comprobanteUrl = await uploadImage(comprobantePago, 'comprobantes_pago');

        const updateData: any = {
            nombre, apellido, telefono, sexo, departamento, edad, escuela, tipoSangre,
            nombrePadres, correo, tallaSueter, grupo, adultoResponsable, direccion,
            alergiasMedicamentos, ministerio, asistenciaFamilia, miembrosFamilia,
            necesitaTransporte, metodoPago, montoPago,
            esComandante: esComandante !== undefined ? !!esComandante : undefined
        };

        if (fotoUrl) updateData.foto = fotoUrl;
        if (comprobanteUrl) updateData.comprobantePago = comprobanteUrl;

        if (costoTotal !== undefined) {
            updateData.costoTotal = parseFloat(costoTotal) || 30;
        }

        if (pagos !== undefined && Array.isArray(pagos)) {
            const processed = await processPagos(pagos, undefined, undefined, metodoPago, updateData.costoTotal);
            updateData.pagos = processed.pagos;
            updateData.montoPago = processed.totalPagado;
            updateData.saldoPendiente = processed.saldoPendiente;
        } else if (updateData.costoTotal !== undefined && montoPago !== undefined) {
            updateData.saldoPendiente = Math.max(0, updateData.costoTotal - (parseFloat(montoPago) || 0));
        }

        const persona = await PersonaDetallada.findByIdAndUpdate(
            id,
            updateData,
            { new: true }
        );

        if (!persona) return res.status(404).json({ message: 'Registro no encontrado' });
        res.json(persona);
    } catch (error: any) {
        res.status(500).json({ message: 'Error al actualizar', error: error.message });
    }
};

export const agregarAbonoPublico = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { monto, metodo, comprobante, nota } = req.body;
        const persona = await PersonaDetallada.findById(id);
        if (!persona) return res.status(404).json({ message: 'Registro no encontrado' });

        const compUrl = await uploadImage(comprobante, 'comprobantes_pago');
        const nuevoPago = {
            monto: parseFloat(monto) || 0,
            metodo: metodo || 'Yappy',
            comprobante: compUrl || undefined,
            fecha: new Date(),
            nota: nota || ''
        };

        const listaPagos = persona.pagos || [];
        listaPagos.push(nuevoPago as any);
        persona.pagos = listaPagos;

        const costo = persona.costoTotal || 30;
        const totalPagado = listaPagos.reduce((acc: number, curr: any) => acc + (curr.monto || 0), 0);
        persona.saldoPendiente = Math.max(0, costo - totalPagado);
        persona.montoPago = totalPagado;
        if (compUrl) {
            persona.comprobantePago = compUrl;
        }

        await persona.save();
        res.json({ message: 'Abono registrado exitosamente', persona });
    } catch (error: any) {
        res.status(500).json({ message: 'Error al agregar abono', error: error.message });
    }
};

export const eliminarPersonaPublico = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        await PersonaDetallada.findByIdAndDelete(id);
        res.json({ message: 'Registro eliminado' });
    } catch (error: any) {
        res.status(500).json({ message: 'Error al eliminar', error: error.message });
    }
};

export const marcarAsistencia = async (req: Request, res: Response) => {
    try {
        const { ids, fecha } = req.body; // ids es un array de IDs de personas, fecha es opcional
        const fechaAsistencia = fecha ? new Date(fecha) : new Date();
        // Normalizar fecha a solo día para evitar múltiples registros el mismo día
        fechaAsistencia.setHours(0, 0, 0, 0);

        await PersonaDetallada.updateMany(
            { _id: { $in: ids } },
            { $addToSet: { asistencias: fechaAsistencia } }
        );

        res.json({ message: 'Asistencias marcadas correctamente' });
    } catch (error: any) {
        res.status(500).json({ message: 'Error al marcar asistencias', error: error.message });
    }
};

export const obtenerCuposConvencion = async (req: Request, res: Response) => {
    try {
        const personas = await PersonaDetallada.find({
            departamento: { $in: ['Convencion', 'Convención', 'Juegos'] }
        }).select('grupo ministerio').lean();

        let voleibol = 0;
        let futbol = 0;
        let pingpong = 0;
        let videojuegos = 0;
        let tiroarco = 0;
        let belleza = 0;
        let arte = 0;
        let square = 0;
        let karaoke = 0;

        personas.forEach(p => {
            const text = normalizeText((p.grupo || '') + ' ' + (p.ministerio || ''));
            if (text.includes('vol')) voleibol++;
            if (text.includes('fut')) futbol++;
            if (text.includes('ping') || text.includes('pong')) pingpong++;
            if (text.includes('video') || text.includes('mario') || text.includes('fifa')) videojuegos++;
            if (text.includes('tiro') || text.includes('arco') || text.includes('flecha')) tiroarco++;
            if (text.includes('belleza') || text.includes('trenza') || text.includes('neon')) belleza++;
            if (text.includes('arte')) arte++;
            if (text.includes('square')) square++;
            if (text.includes('karaoke')) karaoke++;
        });

        res.json({
            voleibol: { count: voleibol, max: 24, disponible: Math.max(0, 24 - voleibol), lleno: voleibol >= 24 },
            futbol: { count: futbol, max: 25, disponible: Math.max(0, 25 - futbol), lleno: futbol >= 25 },
            pingpong: { count: pingpong, max: 25, disponible: Math.max(0, 25 - pingpong), lleno: pingpong >= 25 },
            videojuegos: { count: videojuegos },
            tiroarco: { count: tiroarco },
            belleza: { count: belleza },
            arte: { count: arte },
            square: { count: square },
            karaoke: { count: karaoke },
            total: personas.length
        });
    } catch (error: any) {
        res.status(500).json({ message: 'Error al obtener cupos de convención', error: error.message });
    }
};
