import mongoose, { Document, Schema } from 'mongoose';

export type CampoTipo =
    | 'text'
    | 'email'
    | 'tel'
    | 'number'
    | 'textarea'
    | 'select'
    | 'checkbox'
    | 'date'
    | 'file'
    | 'actividad';

export interface IActividadOpcion {
    id: string;
    nombre: string;
    limite?: number | null;
    ocupados?: number;
}

export interface ICampoFormulario {
    id: string;
    label: string;
    tipo: CampoTipo;
    placeholder?: string;
    requerido: boolean;
    opciones?: string[];
    actividades?: IActividadOpcion[];
    multiple?: boolean;
    mostrarEnQr?: boolean;
}

export interface ICategoriaEntrada {
    id: string;
    nombre: string;
    descripcion?: string;
    precio: number | null;
    bloqueado: boolean;
    maxPorCompra?: number;
}

export interface IMetodoPago {
    id: string;
    nombre: string;
    requiereComprobante: boolean;
    instrucciones?: string;
}

export interface IDynamicForm extends Document {
    slug: string;
    titulo: string;
    organizador?: string;
    slogan?: string;
    descripcion?: string;
    fechaEvento?: string;
    lugarEvento?: string;
    horarioEvento?: string;
    imagenPortada?: string;
    imagenFondo?: string;
    colorAcento: string;
    campos: ICampoFormulario[];
    entradasConfig: {
        habilitado: boolean;
        tituloSeccion?: string;
        categorias: ICategoriaEntrada[];
    };
    pagoConfig: {
        habilitado: boolean;
        tituloSeccion?: string;
        metodos: IMetodoPago[];
    };
    qrConfig: {
        habilitado: boolean;
        modo: 'individual' | 'unico';
        tituloPase?: string;
        rangoHabilitado?: boolean;
        numeroMin?: number | null;
        numeroMax?: number | null;
        ultimoNumero?: number | null;
    };
    activo: boolean;
    creadoPor?: mongoose.Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
}

const ActividadOpcionSchema = new Schema<IActividadOpcion>(
    {
        id: { type: String, required: true },
        nombre: { type: String, required: true, trim: true },
        limite: { type: Number, default: null },
        ocupados: { type: Number, default: 0 }
    },
    { _id: false }
);

const CampoFormularioSchema = new Schema<ICampoFormulario>(
    {
        id: { type: String, required: true },
        label: { type: String, required: true, trim: true },
        tipo: {
            type: String,
            enum: [
                'text',
                'email',
                'tel',
                'number',
                'textarea',
                'select',
                'checkbox',
                'date',
                'file',
                'actividad'
            ],
            default: 'text'
        },
        placeholder: { type: String, default: '' },
        requerido: { type: Boolean, default: true },
        opciones: { type: [String], default: [] },
        actividades: { type: [ActividadOpcionSchema], default: [] },
        multiple: { type: Boolean, default: false },
        mostrarEnQr: { type: Boolean, default: true }
    },
    { _id: false }
);

const CategoriaEntradaSchema = new Schema<ICategoriaEntrada>(
    {
        id: { type: String, required: true },
        nombre: { type: String, required: true, trim: true },
        descripcion: { type: String, default: '' },
        precio: { type: Number, default: null },
        bloqueado: { type: Boolean, default: false },
        maxPorCompra: { type: Number, default: 20 }
    },
    { _id: false }
);

const MetodoPagoSchema = new Schema<IMetodoPago>(
    {
        id: { type: String, required: true },
        nombre: { type: String, required: true, trim: true },
        requiereComprobante: { type: Boolean, default: true },
        instrucciones: { type: String, default: '' }
    },
    { _id: false }
);

const DynamicFormSchema = new Schema<IDynamicForm>(
    {
        slug: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },
        titulo: { type: String, required: true, trim: true },
        organizador: { type: String, trim: true, default: '' },
        slogan: { type: String, trim: true, default: '' },
        descripcion: { type: String, trim: true, default: '' },
        fechaEvento: { type: String, trim: true, default: '' },
        lugarEvento: { type: String, trim: true, default: '' },
        horarioEvento: { type: String, trim: true, default: '' },
        imagenPortada: { type: String, default: '' },
        imagenFondo: { type: String, default: '' },
        colorAcento: { type: String, default: '#f59e0b' },
        campos: { type: [CampoFormularioSchema], default: [] },
        entradasConfig: {
            habilitado: { type: Boolean, default: false },
            tituloSeccion: { type: String, default: 'Selección de entradas' },
            categorias: { type: [CategoriaEntradaSchema], default: [] }
        },
        pagoConfig: {
            habilitado: { type: Boolean, default: false },
            tituloSeccion: { type: String, default: 'Información de pago' },
            metodos: { type: [MetodoPagoSchema], default: [] }
        },
        qrConfig: {
            habilitado: { type: Boolean, default: true },
            modo: { type: String, enum: ['individual', 'unico'], default: 'individual' },
            tituloPase: { type: String, default: 'Entrada Digital' },
            rangoHabilitado: { type: Boolean, default: false },
            numeroMin: { type: Number, default: null },
            numeroMax: { type: Number, default: null },
            ultimoNumero: { type: Number, default: null }
        },
        activo: { type: Boolean, default: true },
        creadoPor: { type: Schema.Types.ObjectId, ref: 'User', required: false }
    },
    {
        timestamps: true
    }
);

export default mongoose.model<IDynamicForm>('DynamicForm', DynamicFormSchema);
