import mongoose, { Document, Schema } from 'mongoose';

export interface IPagoDetalle {
    monto: number;
    fecha?: Date;
    metodo?: string;
    comprobante?: string;
    nota?: string;
}

export interface IPersonaDetallada extends Document {
    nombre: string;
    apellido: string;
    telefono: string;
    sexo?: string;
    edad?: number;
    escuela?: string;
    tipoSangre?: string;
    nombrePadres?: string;
    correo?: string;
    tallaSueter?: string;
    grupo?: string;
    adultoResponsable?: string;
    direccion?: string;
    alergiasMedicamentos?: string;
    asistencias: Date[];
    departamento: string;
    usuario?: mongoose.Types.ObjectId;
    foto?: string;
    ministerio?: string;
    asistenciaFamilia?: string;
    miembrosFamilia?: number;
    necesitaTransporte?: string;
    metodoPago?: string;
    montoPago?: number;
    comprobantePago?: string;
    costoTotal?: number;
    saldoPendiente?: number;
    pagos?: IPagoDetalle[];
    esComandante?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

const PersonaDetalladaSchema: Schema = new Schema({
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    apellido: {
        type: String,
        required: true,
        trim: true
    },
    telefono: {
        type: String,
        required: true,
        trim: true
    },
    sexo: {
        type: String,
        required: false,
        trim: true
    },
    edad: {
        type: Number,
        required: false
    },
    escuela: {
        type: String,
        required: false,
        trim: true
    },
    tipoSangre: {
        type: String,
        required: false,
        trim: true
    },
    nombrePadres: {
        type: String,
        required: false,
        trim: true
    },
    correo: {
        type: String,
        required: false,
        trim: true
    },
    tallaSueter: {
        type: String,
        required: false,
        trim: true
    },
    grupo: {
        type: String,
        required: false,
        trim: true
    },
    adultoResponsable: {
        type: String,
        required: false,
        trim: true
    },
    direccion: {
        type: String,
        required: false,
        trim: true
    },
    alergiasMedicamentos: {
        type: String,
        required: false,
        trim: true
    },
    asistencias: {
        type: [Date],
        default: []
    },
    departamento: {
        type: String,
        default: 'Teen'
    },
    usuario: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    foto: {
        type: String,
        required: false
    },
    ministerio: {
        type: String,
        required: false,
        trim: true
    },
    asistenciaFamilia: {
        type: String,
        required: false,
        trim: true
    },
    miembrosFamilia: {
        type: Number,
        required: false
    },
    necesitaTransporte: {
        type: String,
        required: false,
        trim: true
    },
    metodoPago: {
        type: String,
        required: false,
        trim: true
    },
    montoPago: {
        type: Number,
        required: false
    },
    comprobantePago: {
        type: String,
        required: false
    },
    costoTotal: {
        type: Number,
        default: 30
    },
    saldoPendiente: {
        type: Number,
        default: 30
    },
    pagos: [{
        monto: { type: Number, required: true },
        fecha: { type: Date, default: Date.now },
        metodo: { type: String, trim: true },
        comprobante: { type: String },
        nota: { type: String, trim: true }
    }],
    esComandante: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Índices para búsquedas
PersonaDetalladaSchema.index({ nombre: 1, apellido: 1 });
PersonaDetalladaSchema.index({ departamento: 1 });

export default mongoose.model<IPersonaDetallada>('PersonaDetallada', PersonaDetalladaSchema);
