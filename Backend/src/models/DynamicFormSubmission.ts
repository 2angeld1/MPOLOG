import mongoose, { Document, Schema } from 'mongoose';

export interface IDatoRespuesta {
    campoId: string;
    label: string;
    tipo: string;
    valor: any;
    mostrarEnQr: boolean;
}

export interface IEntradaSeleccionada {
    categoriaId: string;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
}

export interface ITicketQr {
    codigo: string;
    numeroQr?: number;
    categoriaNombre: string;
    numero: number;
    totalEnCompra: number;
    usado: boolean;
    fechaUso?: Date;
    validadoPor?: mongoose.Types.ObjectId;
    validadoPorNombre?: string;
}

export interface IActividadSeleccionada {
    campoId: string;
    actividadId: string;
    nombre: string;
}

export interface IDynamicFormSubmission extends Document {
    formularioId: mongoose.Types.ObjectId;
    slug: string;
    codigoCompra: string;
    datos: Record<string, any>;
    datosResumen: IDatoRespuesta[];
    actividadesSeleccionadas?: IActividadSeleccionada[];
    entradas: IEntradaSeleccionada[];
    montoTotal: number;
    pago: {
        metodo?: string;
        comprobanteUrl?: string;
    };
    tickets: ITicketQr[];
    createdAt?: Date;
    updatedAt?: Date;
}

const DatoRespuestaSchema = new Schema<IDatoRespuesta>(
    {
        campoId: { type: String, required: true },
        label: { type: String, required: true },
        tipo: { type: String, required: true },
        valor: { type: Schema.Types.Mixed },
        mostrarEnQr: { type: Boolean, default: true }
    },
    { _id: false }
);

const EntradaSeleccionadaSchema = new Schema<IEntradaSeleccionada>(
    {
        categoriaId: { type: String, required: true },
        nombre: { type: String, required: true },
        cantidad: { type: Number, required: true, min: 0 },
        precioUnitario: { type: Number, required: true, min: 0 },
        subtotal: { type: Number, required: true, min: 0 }
    },
    { _id: false }
);

const TicketQrSchema = new Schema<ITicketQr>(
    {
        codigo: { type: String, required: true },
        numeroQr: { type: Number, required: false },
        categoriaNombre: { type: String, required: true },
        numero: { type: Number, required: true },
        totalEnCompra: { type: Number, required: true },
        usado: { type: Boolean, default: false },
        fechaUso: { type: Date, required: false },
        validadoPor: { type: Schema.Types.ObjectId, ref: 'User', required: false },
        validadoPorNombre: { type: String, required: false }
    },
    { _id: false }
);

const ActividadSeleccionadaSchema = new Schema<IActividadSeleccionada>(
    {
        campoId: { type: String, required: true },
        actividadId: { type: String, required: true },
        nombre: { type: String, required: true }
    },
    { _id: false }
);

const DynamicFormSubmissionSchema = new Schema<IDynamicFormSubmission>(
    {
        formularioId: {
            type: Schema.Types.ObjectId,
            ref: 'DynamicForm',
            required: true,
            index: true
        },
        slug: { type: String, required: true, index: true },
        codigoCompra: { type: String, required: true, unique: true },
        datos: { type: Schema.Types.Mixed, default: {} },
        datosResumen: { type: [DatoRespuestaSchema], default: [] },
        actividadesSeleccionadas: { type: [ActividadSeleccionadaSchema], default: [] },
        entradas: { type: [EntradaSeleccionadaSchema], default: [] },
        montoTotal: { type: Number, default: 0 },
        pago: {
            metodo: { type: String, default: '' },
            comprobanteUrl: { type: String, default: '' }
        },
        tickets: { type: [TicketQrSchema], default: [] }
    },
    {
        timestamps: true
    }
);

DynamicFormSubmissionSchema.index({ 'tickets.codigo': 1 }, { unique: true, sparse: true });
DynamicFormSubmissionSchema.index(
    { 'tickets.numeroQr': 1 },
    {
        unique: true,
        partialFilterExpression: { 'tickets.numeroQr': { $type: 'number' } }
    }
);

export default mongoose.model<IDynamicFormSubmission>(
    'DynamicFormSubmission',
    DynamicFormSubmissionSchema
);
