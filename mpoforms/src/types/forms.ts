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

export interface ActividadOpcion {
  id: string;
  nombre: string;
  limite?: number | null;
  ocupados?: number;
}

export interface CampoFormulario {
  id: string;
  label: string;
  tipo: CampoTipo;
  placeholder?: string;
  requerido: boolean;
  opciones?: string[];
  actividades?: ActividadOpcion[];
  multiple?: boolean;
  mostrarEnQr?: boolean;
}

export interface CategoriaEntrada {
  id: string;
  nombre: string;
  descripcion?: string;
  precio: number | null;
  bloqueado: boolean;
  maxPorCompra?: number;
}

export interface MetodoPago {
  id: string;
  nombre: string;
  requiereComprobante: boolean;
  instrucciones?: string;
}

export interface QrCuposInfo {
  rangoHabilitado: boolean;
  numeroMin: number;
  numeroMax: number;
  ultimoNumero: number;
  capacidadTotal: number;
  emitidos: number;
  disponibles: number;
  agotado: boolean;
}

export interface DynamicForm {
  _id?: string;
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
  campos: CampoFormulario[];
  entradasConfig: {
    habilitado: boolean;
    tituloSeccion?: string;
    categorias: CategoriaEntrada[];
  };
  pagoConfig: {
    habilitado: boolean;
    tituloSeccion?: string;
    metodos: MetodoPago[];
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
  cuposInfo?: QrCuposInfo | null;
  activo: boolean;
  createdAt?: string;
  updatedAt?: string;
  stats?: {
    totalRegistros: number;
    totalRecaudado: number;
    totalTickets: number;
  };
}

export interface DatoRespuesta {
  campoId: string;
  label: string;
  tipo: string;
  valor: any;
  mostrarEnQr: boolean;
}

export interface EntradaSeleccionada {
  categoriaId: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface TicketQr {
  codigo: string;
  numeroQr?: number;
  categoriaNombre: string;
  numero: number;
  totalEnCompra: number;
  usado: boolean;
  fechaUso?: string;
  validadoPorNombre?: string;
}

export interface DynamicFormSubmission {
  _id: string;
  formularioId: string;
  slug: string;
  codigoCompra: string;
  datos: Record<string, any>;
  datosResumen: DatoRespuesta[];
  entradas: EntradaSeleccionada[];
  montoTotal: number;
  pago: {
    metodo?: string;
    comprobanteUrl?: string;
  };
  tickets: TicketQr[];
  createdAt: string;
}

export interface TicketValidationResponse {
  ticket: TicketQr;
  formulario: {
    _id: string;
    titulo: string;
    organizador?: string;
    slogan?: string;
    fechaEvento?: string;
    lugarEvento?: string;
    horarioEvento?: string;
    imagenPortada?: string;
    imagenFondo?: string;
    colorAcento?: string;
  };
  submission: {
    _id: string;
    codigoCompra: string;
    createdAt: string;
    datosResumen: DatoRespuesta[];
    entradas: EntradaSeleccionada[];
    montoTotal: number;
    pago: {
      metodo?: string;
      comprobanteUrl?: string;
    };
    ticketsResumen: {
      total: number;
      usados: number;
      pendientes: number;
    };
  };
}
