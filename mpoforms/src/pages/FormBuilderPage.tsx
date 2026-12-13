import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Save,
  Image as ImageIcon,
  Ticket,
  CreditCard,
  QrCode,
  Upload,
  Lock,
  AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AdminLayout } from '../components/AdminLayout';
import { fileToBase64, formsService } from '../services/api';
import type {
  ActividadOpcion,
  CampoFormulario,
  CampoTipo,
  CategoriaEntrada,
  DynamicForm,
  MetodoPago
} from '../types/forms';
import {
  findOverlappingRangeForm,
  formatQrNumber,
  slugify,
  suggestNextQrRange
} from '../utils/qrFormatting';

const uid = () => Math.random().toString(36).slice(2, 10);

const emptyForm: DynamicForm = {
  slug: '',
  titulo: '',
  organizador: '',
  slogan: '',
  descripcion: '',
  fechaEvento: '',
  lugarEvento: '',
  horarioEvento: '',
  imagenPortada: '',
  imagenFondo: '',
  colorAcento: '#f59e0b',
  campos: [
    { id: uid(), label: 'Nombre', tipo: 'text', placeholder: 'Tu nombre', requerido: true, opciones: [], mostrarEnQr: true },
    { id: uid(), label: 'Apellido', tipo: 'text', placeholder: 'Tu apellido', requerido: true, opciones: [], mostrarEnQr: true },
    { id: uid(), label: 'Teléfono (WhatsApp)', tipo: 'tel', placeholder: 'Ej: 6000-0000', requerido: true, opciones: [], mostrarEnQr: true }
  ],
  entradasConfig: {
    habilitado: false,
    tituloSeccion: 'Selección de entradas',
    categorias: []
  },
  pagoConfig: {
    habilitado: false,
    tituloSeccion: 'Información de pago',
    metodos: [
      { id: uid(), nombre: 'Yappy', requiereComprobante: true, instrucciones: '' },
      { id: uid(), nombre: 'Transferencia bancaria', requiereComprobante: true, instrucciones: '' },
      { id: uid(), nombre: 'Efectivo', requiereComprobante: false, instrucciones: '' }
    ]
  },
  qrConfig: {
    habilitado: true,
    modo: 'individual',
    tituloPase: 'Entrada Digital',
    rangoHabilitado: false,
    numeroMin: null,
    numeroMax: null
  },
  activo: true
};

const FIELD_TYPES: { value: CampoTipo; label: string }[] = [
  { value: 'text', label: 'Texto corto' },
  { value: 'tel', label: 'Teléfono / WhatsApp' },
  { value: 'email', label: 'Correo electrónico' },
  { value: 'number', label: 'Número' },
  { value: 'date', label: 'Fecha' },
  { value: 'textarea', label: 'Párrafo / Texto largo' },
  { value: 'select', label: 'Lista desplegable' },
  { value: 'actividad', label: 'Actividad (con límite de cupos)' },
  { value: 'checkbox', label: 'Casilla de verificación' },
  { value: 'file', label: 'Archivo / Imagen' }
];

export function FormBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState<DynamicForm>(emptyForm);
  const [existingForms, setExistingForms] = useState<DynamicForm[]>([]);
  const [slugTouched, setSlugTouched] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<'portada' | 'fondo' | null>(null);

  useEffect(() => {
    formsService
      .list()
      .then(setExistingForms)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    formsService
      .getById(id)
      .then((data) => {
        setForm(data);
        setSlugTouched(true);
      })
      .catch(() => {
        toast.error('No se pudo cargar el formulario');
        navigate('/');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      titulo: value,
      slug: !slugTouched && !isEdit ? slugify(value) : prev.slug
    }));
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'imagenPortada' | 'imagenFondo'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAsset(target === 'imagenPortada' ? 'portada' : 'fondo');
    try {
      const base64 = await fileToBase64(file);
      const url = await formsService.uploadAsset(
        base64,
        target === 'imagenPortada' ? 'mpoforms_portadas' : 'mpoforms_fondos'
      );
      setForm((prev) => ({ ...prev, [target]: url }));
      toast.success('Imagen subida a Cloudinary');
    } catch {
      toast.error('Error al subir imagen');
    } finally {
      setUploadingAsset(null);
    }
  };

  // Campos dinámicos
  const addCampo = () => {
    const newField: CampoFormulario = {
      id: uid(),
      label: '',
      tipo: 'text',
      placeholder: '',
      requerido: true,
      opciones: [],
      mostrarEnQr: true
    };
    setForm((prev) => ({ ...prev, campos: [...prev.campos, newField] }));
  };

  const updateCampo = (index: number, patch: Partial<CampoFormulario>) => {
    setForm((prev) => {
      const next = [...prev.campos];
      next[index] = { ...next[index], ...patch };
      return { ...prev, campos: next };
    });
  };

  const moveCampo = (index: number, dir: -1 | 1) => {
    setForm((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.campos.length) return prev;
      const next = [...prev.campos];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return { ...prev, campos: next };
    });
  };

  const removeCampo = (index: number) => {
    setForm((prev) => ({
      ...prev,
      campos: prev.campos.filter((_, i) => i !== index)
    }));
  };

  const addActividadToCampo = (campoIdx: number) => {
    const newAct: ActividadOpcion = { id: uid(), nombre: '', limite: null, ocupados: 0 };
    setForm((prev) => {
      const next = [...prev.campos];
      const current = next[campoIdx];
      next[campoIdx] = {
        ...current,
        actividades: [...(current.actividades || []), newAct]
      };
      return { ...prev, campos: next };
    });
  };

  const updateActividadInCampo = (
    campoIdx: number,
    actIdx: number,
    patch: Partial<ActividadOpcion>
  ) => {
    setForm((prev) => {
      const next = [...prev.campos];
      const acts = [...(next[campoIdx].actividades || [])];
      acts[actIdx] = { ...acts[actIdx], ...patch };
      next[campoIdx] = { ...next[campoIdx], actividades: acts };
      return { ...prev, campos: next };
    });
  };

  const removeActividadFromCampo = (campoIdx: number, actIdx: number) => {
    setForm((prev) => {
      const next = [...prev.campos];
      next[campoIdx] = {
        ...next[campoIdx],
        actividades: (next[campoIdx].actividades || []).filter((_, i) => i !== actIdx)
      };
      return { ...prev, campos: next };
    });
  };

  // Categorías de entradas
  const addCategoria = () => {
    const cat: CategoriaEntrada = {
      id: uid(),
      nombre: '',
      descripcion: '',
      precio: 0,
      bloqueado: false,
      maxPorCompra: 20
    };
    setForm((prev) => ({
      ...prev,
      entradasConfig: {
        ...prev.entradasConfig,
        categorias: [...prev.entradasConfig.categorias, cat]
      }
    }));
  };

  const updateCategoria = (index: number, patch: Partial<CategoriaEntrada>) => {
    setForm((prev) => {
      const cats = [...prev.entradasConfig.categorias];
      cats[index] = { ...cats[index], ...patch };
      return { ...prev, entradasConfig: { ...prev.entradasConfig, categorias: cats } };
    });
  };

  const removeCategoria = (index: number) => {
    setForm((prev) => ({
      ...prev,
      entradasConfig: {
        ...prev.entradasConfig,
        categorias: prev.entradasConfig.categorias.filter((_, i) => i !== index)
      }
    }));
  };

  // Métodos de pago
  const addMetodoPago = () => {
    const m: MetodoPago = {
      id: uid(),
      nombre: '',
      requiereComprobante: true,
      instrucciones: ''
    };
    setForm((prev) => ({
      ...prev,
      pagoConfig: {
        ...prev.pagoConfig,
        metodos: [...prev.pagoConfig.metodos, m]
      }
    }));
  };

  const updateMetodoPago = (index: number, patch: Partial<MetodoPago>) => {
    setForm((prev) => {
      const metodos = [...prev.pagoConfig.metodos];
      metodos[index] = { ...metodos[index], ...patch };
      return { ...prev, pagoConfig: { ...prev.pagoConfig, metodos } };
    });
  };

  const removeMetodoPago = (index: number) => {
    setForm((prev) => ({
      ...prev,
      pagoConfig: {
        ...prev.pagoConfig,
        metodos: prev.pagoConfig.metodos.filter((_, i) => i !== index)
      }
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.titulo.trim() || !form.slug.trim()) {
      toast.error('El título y el enlace (slug) son obligatorios');
      return;
    }

    const emptyField = form.campos.find((c) => !c.label.trim());
    if (emptyField) {
      toast.error('Todos los campos dinámicos deben tener un nombre/etiqueta');
      return;
    }

    for (const c of form.campos) {
      if (c.tipo === 'actividad') {
        const acts = c.actividades || [];
        if (acts.length === 0) {
          toast.error(`Agrega al menos una actividad en "${c.label}"`);
          return;
        }
        const emptyAct = acts.find((a) => !a.nombre.trim());
        if (emptyAct) {
          toast.error(`Todas las actividades en "${c.label}" deben tener nombre`);
          return;
        }
        const invalidLim = acts.find(
          (a) =>
            a.limite !== null &&
            a.limite !== undefined &&
            (!Number.isInteger(Number(a.limite)) || Number(a.limite) < 1)
        );
        if (invalidLim) {
          toast.error(`El límite de "${invalidLim.nombre}" debe ser un entero mayor o igual a 1`);
          return;
        }
      }
    }

    if (form.entradasConfig.habilitado) {
      const emptyCat = form.entradasConfig.categorias.find((c) => !c.nombre.trim());
      if (emptyCat || form.entradasConfig.categorias.length === 0) {
        toast.error('Agrega al menos una categoría de entrada con nombre válido');
        return;
      }
    }

    if (form.pagoConfig.habilitado) {
      const emptyMethod = form.pagoConfig.metodos.find((m) => !m.nombre.trim());
      if (emptyMethod || form.pagoConfig.metodos.length === 0) {
        toast.error('Agrega al menos un método de pago con nombre válido');
        return;
      }
    }

    if (form.qrConfig.habilitado && form.qrConfig.rangoHabilitado) {
      const min = Number(form.qrConfig.numeroMin);
      const max = Number(form.qrConfig.numeroMax);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) {
        toast.error('El rango de numeración QR debe tener enteros válidos (mínimo >= 1 y máximo >= mínimo)');
        return;
      }
      if (overlappingForm) {
        toast.error(`El rango QR se cruza con "${overlappingForm.titulo}". Usa un rango diferente.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload: DynamicForm = {
        ...form,
        entradasConfig: {
          ...form.entradasConfig,
          categorias: form.entradasConfig.categorias.map((c) => ({
            ...c,
            precio: c.bloqueado ? null : Number(c.precio ?? 0)
          }))
        }
      };

      if (isEdit && id) {
        await formsService.update(id, payload);
        toast.success('Formulario actualizado');
      } else {
        await formsService.create(payload);
        toast.success('Formulario creado con éxito');
      }
      navigate('/');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Error al guardar el formulario');
    } finally {
      setSaving(false);
    }
  };

  const qrMinNum = Number(form.qrConfig.numeroMin);
  const qrMaxNum = Number(form.qrConfig.numeroMax);
  const overlappingForm = useMemo(() => {
    if (!form.qrConfig.habilitado || !form.qrConfig.rangoHabilitado) return undefined;
    return findOverlappingRangeForm(existingForms, qrMinNum, qrMaxNum, id);
  }, [existingForms, form.qrConfig.habilitado, form.qrConfig.rangoHabilitado, qrMinNum, qrMaxNum, id]);

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex justify-center py-20">
          <div className="w-9 h-9 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              {isEdit ? 'Editar Formulario' : 'Crear Nuevo Formulario'}
            </h1>
            <p className="text-xs text-slate-400">
              Configura portada, fondo, campos ilimitados, entradas con cálculo automático, pagos y QR.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 pb-16">
        {/* 1. Información General */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
            1. Información del Evento / Formulario
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Título del Formulario *
              </label>
              <input
                type="text"
                required
                value={form.titulo}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Ej: MENTOR FEST 2027"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Enlace público (slug) *
              </label>
              <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl overflow-hidden focus-within:border-amber-500">
                <span className="px-3 text-xs text-slate-500 bg-slate-900/70 py-2.5 border-r border-slate-800">
                  /f/
                </span>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                  }}
                  placeholder="mentor-fest-2027"
                  className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Organizador / Anfitrión
              </label>
              <input
                type="text"
                value={form.organizador || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, organizador: e.target.value }))}
                placeholder="Ej: Fundación Mentor Club / Depto. Logística"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Slogan / Frase
              </label>
              <input
                type="text"
                value={form.slogan || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, slogan: e.target.value }))}
                placeholder='Ej: "Inspirando hoy, líderes del mañana"'
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Fecha
              </label>
              <input
                type="text"
                value={form.fechaEvento || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, fechaEvento: e.target.value }))}
                placeholder="Ej: Sábado 30 de enero de 2027"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Lugar
              </label>
              <input
                type="text"
                value={form.lugarEvento || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, lugarEvento: e.target.value }))}
                placeholder="Ej: Estacionamientos de Anclas Mall"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Horario
              </label>
              <input
                type="text"
                value={form.horarioEvento || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, horarioEvento: e.target.value }))}
                placeholder="Ej: 4:00 p. m. a 8:00 p. m."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Color de acento
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.colorAcento || '#f59e0b'}
                  onChange={(e) => setForm((prev) => ({ ...prev, colorAcento: e.target.value }))}
                  className="h-10 w-14 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-400">{form.colorAcento}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Descripción / Indicaciones generales
            </label>
            <textarea
              rows={3}
              value={form.descripcion || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, descripcion: e.target.value }))}
              placeholder="Detalles adicionales que verán los asistentes..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        </section>

        {/* 2. Portada y Fondo */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-400">
            <ImageIcon className="w-4 h-4" />
            2. Imagen de Portada y Fondo (Cloudinary)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Portada */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-300">Imagen de Portada (Banner)</span>
                {form.imagenPortada && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, imagenPortada: '' }))}
                    className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    Quitar
                  </button>
                )}
              </div>

              {form.imagenPortada && (
                <img
                  src={form.imagenPortada}
                  alt="Portada"
                  className="w-full h-36 object-cover rounded-lg border border-slate-800"
                />
              )}

              <div className="flex gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingAsset === 'portada' ? 'Subiendo...' : 'Subir portada'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingAsset !== null}
                    onChange={(e) => handleImageUpload(e, 'imagenPortada')}
                  />
                </label>
                <input
                  type="url"
                  value={form.imagenPortada || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, imagenPortada: e.target.value }))}
                  placeholder="o pega una URL..."
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Fondo */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-300">Imagen de Fondo (Página)</span>
                {form.imagenFondo && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, imagenFondo: '' }))}
                    className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    Quitar
                  </button>
                )}
              </div>

              {form.imagenFondo && (
                <img
                  src={form.imagenFondo}
                  alt="Fondo"
                  className="w-full h-36 object-cover rounded-lg border border-slate-800"
                />
              )}

              <div className="flex gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingAsset === 'fondo' ? 'Subiendo...' : 'Subir fondo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingAsset !== null}
                    onChange={(e) => handleImageUpload(e, 'imagenFondo')}
                  />
                </label>
                <input
                  type="url"
                  value={form.imagenFondo || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, imagenFondo: e.target.value }))}
                  placeholder="o pega una URL..."
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Campos Dinámicos Ilimitados */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                3. Campos del Formulario (Ilimitados)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Agrega todos los campos que necesites y marca cuáles son esenciales al escanear el QR.
              </p>
            </div>
            <button
              type="button"
              onClick={addCampo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar campo
            </button>
          </div>

          <div className="space-y-3">
            {form.campos.map((campo, idx) => (
              <div
                key={campo.id}
                className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                      Etiqueta / Pregunta *
                    </label>
                    <input
                      type="text"
                      required
                      value={campo.label}
                      onChange={(e) => updateCampo(idx, { label: e.target.value })}
                      placeholder="Ej: Correo electrónico"
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                      Tipo de campo
                    </label>
                    <select
                      value={campo.tipo}
                      onChange={(e) => {
                        const nextTipo = e.target.value as CampoTipo;
                        if (nextTipo === 'actividad' && (!campo.actividades || campo.actividades.length === 0)) {
                          updateCampo(idx, {
                            tipo: nextTipo,
                            actividades: [{ id: uid(), nombre: '', limite: null, ocupados: 0 }]
                          });
                        } else {
                          updateCampo(idx, { tipo: nextTipo });
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                      Placeholder (opcional)
                    </label>
                    <input
                      type="text"
                      value={campo.placeholder || ''}
                      onChange={(e) => updateCampo(idx, { placeholder: e.target.value })}
                      placeholder="Texto de ayuda..."
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => moveCampo(idx, -1)}
                      disabled={idx === 0}
                      className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
                      title="Subir"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveCampo(idx, 1)}
                      disabled={idx === form.campos.length - 1}
                      className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
                      title="Bajar"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCampo(idx)}
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                      title="Eliminar campo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {campo.tipo === 'select' && (
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                      Opciones (separadas por coma)
                    </label>
                    <input
                      type="text"
                      value={(campo.opciones || []).join(', ')}
                      onChange={(e) =>
                        updateCampo(idx, {
                          opciones: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        })
                      }
                      placeholder="Opción 1, Opción 2, Opción 3"
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                {campo.tipo === 'actividad' && (
                  <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-200 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(campo.multiple)}
                          onChange={(e) => updateCampo(idx, { multiple: e.target.checked })}
                          className="accent-amber-500 w-4 h-4"
                        />
                        Permitir seleccionar varias actividades
                      </label>

                      <button
                        type="button"
                        onClick={() => addActividadToCampo(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar actividad
                      </button>
                    </div>

                    <div className="space-y-2">
                      {(campo.actividades || []).map((act, actIdx) => (
                        <div
                          key={act.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5"
                        >
                          <div className="sm:col-span-6">
                            <label className="block text-[10px] uppercase text-slate-400 font-semibold mb-1">
                              Actividad *
                            </label>
                            <input
                              type="text"
                              required
                              value={act.nombre}
                              onChange={(e) =>
                                updateActividadInCampo(idx, actIdx, { nombre: e.target.value })
                              }
                              placeholder="Ej: Fútbol"
                              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-500"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="block text-[10px] uppercase text-slate-400 font-semibold mb-1">
                              Límite de personas (opcional)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={act.limite ?? ''}
                              onChange={(e) =>
                                updateActividadInCampo(idx, actIdx, {
                                  limite:
                                    e.target.value === '' ? null : parseInt(e.target.value, 10)
                                })
                              }
                              placeholder="Sin límite"
                              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-500"
                            />
                          </div>

                          <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-4">
                            {isEdit && (act.ocupados ?? 0) > 0 && (
                              <span className="text-[11px] font-semibold text-amber-300">
                                {act.ocupados}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => removeActividadFromCampo(idx, actIdx)}
                              disabled={(campo.actividades || []).length <= 1}
                              className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 disabled:opacity-30 text-red-400 cursor-pointer"
                              title="Eliminar actividad"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={campo.requerido}
                      onChange={(e) => updateCampo(idx, { requerido: e.target.checked })}
                      className="accent-amber-500 w-4 h-4"
                    />
                    Obligatorio
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={campo.mostrarEnQr !== false}
                      onChange={(e) => updateCampo(idx, { mostrarEnQr: e.target.checked })}
                      className="accent-amber-500 w-4 h-4"
                    />
                    Mostrar al escanear QR (info esencial)
                  </label>
                </div>
              </div>
            ))}

            {form.campos.length === 0 && (
              <div className="text-center py-6 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                No hay campos agregados todavía. Haz clic en "Agregar campo".
              </div>
            )}
          </div>
        </section>

        {/* 4. Entradas y Cálculo Automático */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Ticket className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                4. Entradas y Cálculo Automático
              </h2>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.entradasConfig.habilitado}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    entradasConfig: { ...prev.entradasConfig, habilitado: e.target.checked }
                  }))
                }
                className="accent-amber-500 w-4 h-4"
              />
              Activar selección de entradas
            </label>
          </div>

          {form.entradasConfig.habilitado && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  Las categorías sin precio ("Bloqueada / Por confirmar") se mostrarán en el formulario en modo solo lectura.
                </p>
                <button
                  type="button"
                  onClick={addCategoria}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar categoría
                </button>
              </div>

              <div className="space-y-3">
                {form.entradasConfig.categorias.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                  >
                    <div className="md:col-span-4">
                      <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                        Categoría *
                      </label>
                      <input
                        type="text"
                        required
                        value={cat.nombre}
                        onChange={(e) => updateCategoria(idx, { nombre: e.target.value })}
                        placeholder="Ej: Adulto – Entrada general"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                        Precio ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={cat.bloqueado}
                        value={cat.bloqueado ? '' : (cat.precio ?? 0)}
                        onChange={(e) =>
                          updateCategoria(idx, {
                            precio: e.target.value === '' ? 0 : parseFloat(e.target.value)
                          })
                        }
                        placeholder={cat.bloqueado ? 'Por confirmar' : '5.00'}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white disabled:opacity-40 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="md:col-span-4 pt-4">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cat.bloqueado}
                          onChange={(e) =>
                            updateCategoria(idx, {
                              bloqueado: e.target.checked,
                              precio: e.target.checked ? null : (cat.precio ?? 0)
                            })
                          }
                          className="accent-amber-500 w-4 h-4"
                        />
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        Precio por confirmar (Bloqueado)
                      </label>
                    </div>

                    <div className="md:col-span-1 flex justify-end pt-4">
                      <button
                        type="button"
                        onClick={() => removeCategoria(idx)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 5. Información de Pago */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                5. Métodos de Pago y Comprobante
              </h2>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.pagoConfig.habilitado}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    pagoConfig: { ...prev.pagoConfig, habilitado: e.target.checked }
                  }))
                }
                className="accent-amber-500 w-4 h-4"
              />
              Activar sección de pago
            </label>
          </div>

          {form.pagoConfig.habilitado && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Define si cada método requiere comprobante obligatorio o si es opcional (ej. Efectivo).
                </p>
                <button
                  type="button"
                  onClick={addMetodoPago}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar método
                </button>
              </div>

              <div className="space-y-3">
                {form.pagoConfig.metodos.map((m, idx) => (
                  <div
                    key={m.id}
                    className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                  >
                    <div className="md:col-span-4">
                      <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                        Nombre del método *
                      </label>
                      <input
                        type="text"
                        required
                        value={m.nombre}
                        onChange={(e) => updateMetodoPago(idx, { nombre: e.target.value })}
                        placeholder="Ej: Yappy"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="md:col-span-4">
                      <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                        Instrucciones (opcional)
                      </label>
                      <input
                        type="text"
                        value={m.instrucciones || ''}
                        onChange={(e) => updateMetodoPago(idx, { instrucciones: e.target.value })}
                        placeholder="Ej: Directorio @FundacionMentorClub"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="md:col-span-3 pt-4">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={m.requiereComprobante}
                          onChange={(e) =>
                            updateMetodoPago(idx, { requiereComprobante: e.target.checked })
                          }
                          className="accent-amber-500 w-4 h-4"
                        />
                        Comprobante obligatorio
                      </label>
                    </div>

                    <div className="md:col-span-1 flex justify-end pt-4">
                      <button
                        type="button"
                        onClick={() => removeMetodoPago(idx)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 6. Configuración de QR */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                6. Generación de QR / Entradas Digitales
              </h2>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.qrConfig.habilitado}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    qrConfig: { ...prev.qrConfig, habilitado: e.target.checked }
                  }))
                }
                className="accent-amber-500 w-4 h-4"
              />
              Generar código QR al enviar
            </label>
          </div>

          {form.qrConfig.habilitado && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Modo de generación de QR
                  </label>
                  <select
                    value={form.qrConfig.modo}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        qrConfig: {
                          ...prev.qrConfig,
                          modo: e.target.value as 'individual' | 'unico'
                        }
                      }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="individual">
                      Individual (1 QR de un solo uso por cada entrada)
                    </option>
                    <option value="unico">
                      Único (1 solo QR para toda la compra / envío)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Título del pase digital
                  </label>
                  <input
                    type="text"
                    value={form.qrConfig.tituloPase || ''}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        qrConfig: { ...prev.qrConfig, tituloPase: e.target.value }
                      }))
                    }
                    placeholder="Ej: Entrada Digital - Mentor Fest 2027"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(form.qrConfig.rangoHabilitado)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const suggested = suggestNextQrRange(existingForms, id);
                        setForm((prev) => ({
                          ...prev,
                          qrConfig: {
                            ...prev.qrConfig,
                            rangoHabilitado: checked,
                            numeroMin: checked
                              ? (prev.qrConfig.numeroMin ?? suggested.numeroMin)
                              : null,
                            numeroMax: checked
                              ? (prev.qrConfig.numeroMax ?? suggested.numeroMax)
                              : null
                          }
                        }));
                      }}
                      className="accent-amber-500 w-4 h-4"
                    />
                    Controlar numeración correlativa y cupo máximo (Mínimo - Máximo)
                  </label>

                  {form.qrConfig.rangoHabilitado && (
                    <button
                      type="button"
                      onClick={() => {
                        const suggested = suggestNextQrRange(existingForms, id);
                        setForm((prev) => ({
                          ...prev,
                          qrConfig: {
                            ...prev.qrConfig,
                            numeroMin: suggested.numeroMin,
                            numeroMax: suggested.numeroMax
                          }
                        }));
                      }}
                      className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Sugerir siguiente bloque de 100
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-400">
                  Asigna un número único correlativo a cada QR (ej: 1–100, 101–200) para que no se repitan entre departamentos y cierra el registro al alcanzar el máximo.
                </p>

                {form.qrConfig.rangoHabilitado && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                          Número mínimo (Desde) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={form.qrConfig.numeroMin ?? ''}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              qrConfig: {
                                ...prev.qrConfig,
                                numeroMin: e.target.value === '' ? null : parseInt(e.target.value, 10)
                              }
                            }))
                          }
                          placeholder="Ej: 1 o 101"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1">
                          Número máximo (Hasta) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={form.qrConfig.numeroMax ?? ''}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              qrConfig: {
                                ...prev.qrConfig,
                                numeroMax: e.target.value === '' ? null : parseInt(e.target.value, 10)
                              }
                            }))
                          }
                          placeholder="Ej: 100 o 200"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {Number.isInteger(qrMinNum) &&
                      Number.isInteger(qrMaxNum) &&
                      qrMinNum >= 1 &&
                      qrMaxNum >= qrMinNum && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                          <span>
                            Capacidad total:{' '}
                            <strong className="text-amber-400">
                              {qrMaxNum - qrMinNum + 1} entradas QR
                            </strong>{' '}
                            ({formatQrNumber(qrMinNum)} al {formatQrNumber(qrMaxNum)})
                          </span>
                          {isEdit && form.cuposInfo?.rangoHabilitado && (
                            <span className="text-slate-400">
                              Emitidos:{' '}
                              <strong className="text-white">
                                {form.cuposInfo.emitidos} / {form.cuposInfo.capacidadTotal}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}

                    {overlappingForm && (
                      <div className="flex items-start gap-2 text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span>
                          El rango se cruza con <strong>{overlappingForm.titulo}</strong> (
                          {formatQrNumber(overlappingForm.qrConfig?.numeroMin)} –{' '}
                          {formatQrNumber(overlappingForm.qrConfig?.numeroMax)}). Los números de QR no pueden repetirse.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <div className="flex items-center justify-end gap-3">
          <Link
            to="/"
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-slate-200"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={saving || uploadingAsset !== null}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-sm font-bold shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Guardando...' : isEdit ? 'Actualizar Formulario' : 'Guardar Formulario'}
          </button>
        </div>
      </form>
    </AdminLayout>
  );
}
