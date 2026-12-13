import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Clock,
  Minus,
  Plus,
  Lock,
  Upload,
  CheckCircle2,
  Printer,
  AlertCircle,
  Send,
  FileCheck2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { QrCodeBox } from '../components/QrCodeBox';
import { fileToBase64, formsService } from '../services/api';
import type { DynamicForm, QrCuposInfo, TicketQr } from '../types/forms';
import { formatQrNumber } from '../utils/qrFormatting';

interface SubmitSuccessState {
  codigoCompra: string;
  montoTotal: number;
  entradas: { categoriaId: string; nombre: string; cantidad: number; subtotal: number }[];
  pago: { metodo?: string; comprobanteUrl?: string };
  tickets: TicketQr[];
  datosResumen: { campoId: string; label: string; valor: any }[];
  cuposInfo?: QrCuposInfo | null;
  formulario: {
    titulo: string;
    organizador?: string;
    fechaEvento?: string;
    lugarEvento?: string;
    horarioEvento?: string;
    qrHabilitado: boolean;
  };
}

export function PublicFormPage() {
  const { slug } = useParams<{ slug: string }>();

  const [form, setForm] = useState<DynamicForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [datos, setDatos] = useState<Record<string, any>>({});
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [metodoPago, setMetodoPago] = useState<string>('');
  const [comprobanteBase64, setComprobanteBase64] = useState<string>('');
  const [comprobanteNombre, setComprobanteNombre] = useState<string>('');
  const [result, setResult] = useState<SubmitSuccessState | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    formsService
      .getPublicForm(slug)
      .then((data) => {
        setForm(data);
        document.title = data.organizador
          ? `${data.titulo} | ${data.organizador}`
          : data.titulo;
        const desc =
          [data.organizador ? `Organiza: ${data.organizador}` : '', data.slogan || data.descripcion || '']
            .filter(Boolean)
            .join(' • ') || `Registro para ${data.titulo}`;
        const setMeta = (selector: string, content: string) => {
          const el = document.querySelector(selector);
          if (el) el.setAttribute('content', content);
        };
        setMeta('meta[name="description"]', desc);
        setMeta('meta[property="og:title"]', data.titulo);
        setMeta('meta[property="og:description"]', desc);
        if (data.pagoConfig?.habilitado && data.pagoConfig.metodos.length > 0) {
          setMetodoPago(data.pagoConfig.metodos[0].nombre);
        }
      })
      .catch((err) => {
        setErrorMsg(err?.response?.data?.message || 'Formulario no encontrado o inactivo');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const montoTotal = useMemo(() => {
    if (!form?.entradasConfig?.habilitado) return 0;
    return form.entradasConfig.categorias.reduce((sum, cat) => {
      if (cat.bloqueado || cat.precio === null || cat.precio === undefined) return sum;
      const qty = cantidades[cat.id] || 0;
      return sum + qty * cat.precio;
    }, 0);
  }, [form, cantidades]);

  const totalEntradas = useMemo(() => {
    if (!form?.entradasConfig?.habilitado) return 0;
    return form.entradasConfig.categorias.reduce((sum, cat) => {
      if (cat.bloqueado || cat.precio === null) return sum;
      return sum + (cantidades[cat.id] || 0);
    }, 0);
  }, [form, cantidades]);

  const selectedMetodoConfig = useMemo(() => {
    return form?.pagoConfig?.metodos.find((m) => m.nombre === metodoPago);
  }, [form, metodoPago]);

  const isAgeFieldLabel = (label = '') => /\bedad\b/i.test(label);
  const isGuardianFieldLabel = (label = '') => /acudiente|responsable|tutor/i.test(label);

  const ageField = useMemo(
    () => form?.campos.find((c) => isAgeFieldLabel(c.label)),
    [form]
  );

  const hasGuardianField = useMemo(
    () => Boolean(form?.campos.some((c) => isGuardianFieldLabel(c.label))),
    [form]
  );

  const isMinorOrEqual19 = useMemo(() => {
    if (!ageField) return false;
    const raw = datos[ageField.id];
    if (raw === undefined || raw === null || String(raw).trim() === '') return false;
    const num = Number(raw);
    return !Number.isNaN(num) && num <= 19;
  }, [ageField, datos]);

  const handleFieldFile = async (campoId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await fileToBase64(file);
      setDatos((prev) => ({ ...prev, [campoId]: b64 }));
      toast.success(`Archivo "${file.name}" adjuntado`);
    } catch {
      toast.error('No se pudo leer el archivo');
    }
  };

  const handleComprobanteFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await fileToBase64(file);
      setComprobanteBase64(b64);
      setComprobanteNombre(file.name);
      toast.success('Comprobante cargado');
    } catch {
      toast.error('Error al cargar el comprobante');
    }
  };

  const remainingIndividualCap =
    form?.cuposInfo?.rangoHabilitado && form.qrConfig?.modo !== 'unico'
      ? form.cuposInfo.disponibles
      : null;

  const updateCantidad = (catId: string, delta: number, max = 50) => {
    setCantidades((prev) => {
      const current = prev[catId] || 0;
      let next = Math.max(0, Math.min(max, current + delta));
      if (delta > 0 && remainingIndividualCap !== null) {
        const otherTotal = Object.entries(prev).reduce(
          (sum, [k, v]) => (k === catId ? sum : sum + (v || 0)),
          0
        );
        const allowedForThis = Math.max(0, remainingIndividualCap - otherTotal);
        next = Math.min(next, allowedForThis);
      }
      return { ...prev, [catId]: next };
    });
  };

  const toggleActividadSelection = (
    campoId: string,
    actividadId: string,
    multiple?: boolean
  ) => {
    setDatos((prev) => {
      if (multiple) {
        const current = Array.isArray(prev[campoId]) ? prev[campoId] : [];
        const exists = current.includes(actividadId);
        const next = exists
          ? current.filter((id: string) => id !== actividadId)
          : [...current, actividadId];
        return { ...prev, [campoId]: next };
      }
      const next = prev[campoId] === actividadId ? '' : actividadId;
      return { ...prev, [campoId]: next };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form || !slug) return;

    for (const campo of form.campos) {
      if (campo.tipo !== 'actividad') continue;
      const val = datos[campo.id];
      const count = Array.isArray(val) ? val.length : val ? 1 : 0;
      if (campo.requerido && count === 0) {
        toast.error(`Debes seleccionar una actividad en "${campo.label}"`);
        return;
      }
    }

    if (isMinorOrEqual19) {
      if (hasGuardianField) {
        const missingGuardian = form.campos.find(
          (c) =>
            isGuardianFieldLabel(c.label) &&
            (datos[c.id] === undefined || datos[c.id] === null || String(datos[c.id]).trim() === '')
        );
        if (missingGuardian) {
          toast.error('Al tener 19 años o menos, debes ingresar el número del acudiente');
          return;
        }
      } else if (!datos.telefonoAcudiente || String(datos.telefonoAcudiente).trim() === '') {
        toast.error('Al tener 19 años o menos, debes ingresar el número del acudiente');
        return;
      }
    }

    if (form.entradasConfig?.habilitado) {
      const hasUnlocked = form.entradasConfig.categorias.some(
        (c) => !c.bloqueado && c.precio !== null
      );
      if (hasUnlocked && totalEntradas === 0) {
        toast.error('Selecciona al menos una entrada');
        return;
      }
      if (remainingIndividualCap !== null && totalEntradas > remainingIndividualCap) {
        toast.error(`Solo quedan ${remainingIndividualCap} entrada(s) disponible(s)`);
        return;
      }
    }

    if (form.cuposInfo?.rangoHabilitado && form.cuposInfo.agotado) {
      toast.error('Este formulario alcanzó su límite máximo de entradas');
      return;
    }

    if (form.pagoConfig?.habilitado) {
      if (!metodoPago) {
        toast.error('Selecciona un método de pago');
        return;
      }
      if (selectedMetodoConfig?.requiereComprobante && !comprobanteBase64) {
        toast.error(`Adjunta el comprobante de pago para ${selectedMetodoConfig.nombre}`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await formsService.submitPublicForm(slug, {
        datos,
        entradas: cantidades,
        pago: form.pagoConfig?.habilitado
          ? { metodo: metodoPago, comprobante: comprobanteBase64 || undefined }
          : {}
      });
      setResult(res);
      if (res.cuposInfo !== undefined) {
        setForm((prev) => (prev ? { ...prev, cuposInfo: res.cuposInfo } : prev));
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast.success('¡Registro completado!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Error al enviar el formulario');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setDatos({});
    setCantidades({});
    setComprobanteBase64('');
    setComprobanteNombre('');
    setResult(null);
    if (slug) {
      formsService.getPublicForm(slug).then(setForm).catch(() => {});
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Cargando formulario...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !form) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white mb-2">Formulario no disponible</h1>
          <p className="text-sm text-slate-400">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const accent = form.colorAcento || '#f59e0b';
  const bgStyle = form.imagenFondo
    ? {
        backgroundImage: `linear-gradient(to bottom, rgba(2, 6, 23, 0.72), rgba(2, 6, 23, 0.94)), url(${form.imagenFondo})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      }
    : undefined;

  return (
    <div
      className="min-h-screen bg-slate-950 py-6 sm:py-10 px-4 flex justify-center items-start"
      style={bgStyle}
    >
      <div className="w-full max-w-2xl bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden">
        {form.imagenPortada ? (
          <div className="w-full max-h-64 overflow-hidden bg-slate-950">
            <img
              src={form.imagenPortada}
              alt={form.titulo}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />
        )}

        <div className="p-6 sm:p-8">
          {result ? (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h2 className="text-2xl font-extrabold text-white">¡Registro Confirmado!</h2>
                <p className="text-sm text-slate-300">
                  Código de compra:{' '}
                  <span className="font-mono font-bold text-amber-400">{result.codigoCompra}</span>
                </p>
                {result.montoTotal > 0 && (
                  <p className="text-sm font-semibold text-emerald-400">
                    Total pagado: ${result.montoTotal.toFixed(2)} ({result.pago?.metodo})
                  </p>
                )}
              </div>

              {result.tickets.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                      Tus Entradas Digitales ({result.tickets.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir
                    </button>
                  </div>
                  <p className="text-xs text-slate-400">
                    Cada código QR es individual y de un solo uso para validar el ingreso el día del evento.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {result.tickets.map((t) => {
                      const qrUrl = `${window.location.origin}/validar/${t.codigo}`;
                      const qrNumLabel = formatQrNumber(t.numeroQr);
                      return (
                        <div
                          key={t.codigo}
                          className="bg-slate-950/90 border border-slate-800 rounded-2xl p-5 flex flex-col items-center text-center"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[11px] uppercase tracking-wider font-bold text-amber-400">
                              Entrada {t.numero} de {t.totalEnCompra}
                            </span>
                            {qrNumLabel && (
                              <span className="text-[11px] font-mono font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                QR {qrNumLabel}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-white mb-4">
                            {t.categoriaNombre}
                          </div>
                          <QrCodeBox
                            value={qrUrl}
                            size={170}
                            fileName={`entrada-${qrNumLabel ? qrNumLabel.replace('#', '') + '-' : ''}${t.codigo}`}
                            label={qrNumLabel ? `${qrNumLabel} • ${t.codigo}` : t.codigo}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="no-print pt-4 border-t border-slate-800 flex justify-center">
                <button
                  type="button"
                  onClick={resetForAnother}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Realizar otro registro
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-7">
              {/* Header */}
              <div className="space-y-3">
                {form.organizador && (
                  <div className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-white/10 text-amber-300">
                    Organiza: {form.organizador}
                  </div>
                )}
                <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                  {form.titulo}
                </h1>
                {form.slogan && (
                  <p className="text-sm italic text-amber-300/90 font-medium">{form.slogan}</p>
                )}
                {form.descripcion && (
                  <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">
                    {form.descripcion}
                  </p>
                )}

                {(form.fechaEvento || form.lugarEvento || form.horarioEvento) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                    {form.fechaEvento && (
                      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="text-xs">
                          <div className="text-slate-400 uppercase text-[10px] font-bold">Fecha</div>
                          <div className="text-slate-100 font-semibold">{form.fechaEvento}</div>
                        </div>
                      </div>
                    )}
                    {form.lugarEvento && (
                      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="text-xs">
                          <div className="text-slate-400 uppercase text-[10px] font-bold">Lugar</div>
                          <div className="text-slate-100 font-semibold">{form.lugarEvento}</div>
                        </div>
                      </div>
                    )}
                    {form.horarioEvento && (
                      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5">
                        <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="text-xs">
                          <div className="text-slate-400 uppercase text-[10px] font-bold">Horario</div>
                          <div className="text-slate-100 font-semibold">{form.horarioEvento}</div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {form.cuposInfo?.rangoHabilitado && !form.cuposInfo.agotado && (
                  <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300">
                    Cupos disponibles: {form.cuposInfo.disponibles} de {form.cuposInfo.capacidadTotal}
                  </div>
                )}
              </div>

              {form.cuposInfo?.rangoHabilitado && form.cuposInfo.agotado ? (
                <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30 text-center space-y-2">
                  <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
                  <h2 className="text-lg font-bold text-white">Cupo Completo</h2>
                  <p className="text-sm text-slate-300">
                    Este formulario ya alcanzó el máximo de {form.cuposInfo.capacidadTotal} entradas permitidas ({formatQrNumber(form.cuposInfo.numeroMin)} – {formatQrNumber(form.cuposInfo.numeroMax)}).
                  </p>
                </div>
              ) : (
                <>

              {/* Campos dinámicos */}
              {form.campos.length > 0 && (
                <div className="space-y-4 pt-5 border-t border-white/10">
                  {form.campos.map((campo) => {
                    const inputId = `field-${campo.id}`;
                    const isAgeField = isAgeFieldLabel(campo.label);
                    const isGuardianField = isGuardianFieldLabel(campo.label);

                    if (ageField && isGuardianField && !isMinorOrEqual19) {
                      return null;
                    }

                    const effectiveRequired =
                      ageField && isGuardianField ? isMinorOrEqual19 : campo.requerido;

                    const fieldContent = (
                      <div key={campo.id} className="space-y-1.5">
                        {campo.tipo !== 'checkbox' && (
                          <label
                            htmlFor={inputId}
                            className="block text-xs font-bold uppercase tracking-wider text-slate-300"
                          >
                            {campo.label}{' '}
                            {effectiveRequired ? (
                              <span className="text-red-400">*</span>
                            ) : (
                              <span className="text-slate-500 font-normal lowercase">(opcional)</span>
                            )}
                          </label>
                        )}

                        {campo.tipo === 'textarea' ? (
                          <textarea
                            id={inputId}
                            required={effectiveRequired}
                            placeholder={campo.placeholder}
                            value={datos[campo.id] || ''}
                            onChange={(e) => setDatos((p) => ({ ...p, [campo.id]: e.target.value }))}
                            rows={3}
                            className="w-full bg-slate-950/85 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                          />
                        ) : campo.tipo === 'select' ? (
                          <select
                            id={inputId}
                            required={effectiveRequired}
                            value={datos[campo.id] || ''}
                            onChange={(e) => setDatos((p) => ({ ...p, [campo.id]: e.target.value }))}
                            className="w-full bg-slate-950/85 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                          >
                            <option value="">Selecciona una opción...</option>
                            {(campo.opciones || []).map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        ) : campo.tipo === 'checkbox' ? (
                          <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              required={effectiveRequired}
                              checked={Boolean(datos[campo.id])}
                              onChange={(e) =>
                                setDatos((p) => ({ ...p, [campo.id]: e.target.checked }))
                              }
                              className="w-4 h-4 accent-amber-500"
                            />
                            {campo.label}
                            {effectiveRequired && <span className="text-red-400">*</span>}
                          </label>
                        ) : campo.tipo === 'actividad' ? (
                          <div className="space-y-2">
                            {campo.multiple && (
                              <p className="text-[11px] text-slate-400">
                                Puedes seleccionar una o varias actividades.
                              </p>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {(campo.actividades || []).map((act) => {
                                const ocupados = act.ocupados || 0;
                                const hasLimit = typeof act.limite === 'number';
                                const disponibles = hasLimit
                                  ? Math.max(0, (act.limite as number) - ocupados)
                                  : null;
                                const isFull = hasLimit && disponibles !== null && disponibles <= 0;
                                const isSelected = campo.multiple
                                  ? Array.isArray(datos[campo.id]) &&
                                    datos[campo.id].includes(act.id)
                                  : datos[campo.id] === act.id;

                                return (
                                  <button
                                    key={act.id}
                                    type="button"
                                    disabled={isFull}
                                    onClick={() =>
                                      toggleActividadSelection(campo.id, act.id, campo.multiple)
                                    }
                                    className={`text-left rounded-xl border p-3.5 transition-all ${
                                      isFull
                                        ? 'bg-slate-950/40 border-slate-800/60 opacity-55 cursor-not-allowed'
                                        : isSelected
                                          ? 'bg-amber-500/15 border-amber-500 text-white cursor-pointer'
                                          : 'bg-slate-950/85 border-slate-800 text-slate-200 hover:border-slate-700 cursor-pointer'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-sm font-bold">{act.nombre}</span>
                                      <span
                                        className={`w-4 h-4 ${
                                          campo.multiple ? 'rounded-md' : 'rounded-full'
                                        } border flex items-center justify-center shrink-0 ${
                                          isSelected
                                            ? 'border-amber-400 bg-amber-500'
                                            : 'border-slate-600'
                                        }`}
                                      >
                                        {isSelected && (
                                          <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                                        )}
                                      </span>
                                    </div>
                                    <div className="text-[11px] mt-1">
                                      {hasLimit ? (
                                        isFull ? (
                                          <span className="text-red-400 font-bold">
                                            Cupo lleno ({act.limite}/{act.limite})
                                          </span>
                                        ) : (
                                          <span className="text-emerald-400 font-semibold">
                                            {disponibles} de {act.limite} cupos disponibles
                                          </span>
                                        )
                                      ) : (
                                        <span className="text-slate-400">Cupos disponibles</span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : campo.tipo === 'file' ? (
                          <label className="flex items-center justify-between bg-slate-950/85 border border-dashed border-slate-700 hover:border-amber-500 rounded-xl px-4 py-3 text-sm text-slate-300 cursor-pointer">
                            <span className="inline-flex items-center gap-2">
                              <Upload className="w-4 h-4 text-amber-400" />
                              {datos[campo.id] ? 'Archivo listo ✓' : 'Seleccionar archivo o imagen'}
                            </span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              required={effectiveRequired && !datos[campo.id]}
                              className="hidden"
                              onChange={(e) => handleFieldFile(campo.id, e)}
                            />
                          </label>
                        ) : (
                          <input
                            id={inputId}
                            type={campo.tipo}
                            required={effectiveRequired}
                            placeholder={campo.placeholder}
                            value={datos[campo.id] || ''}
                            onChange={(e) => setDatos((p) => ({ ...p, [campo.id]: e.target.value }))}
                            className="w-full bg-slate-950/85 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                          />
                        )}

                        {isAgeField && (
                          <p className="text-[11px] text-slate-400">
                            Si tienes 19 años o menos, se solicitará el número de tu acudiente.
                          </p>
                        )}
                      </div>
                    );

                    return (
                      <div key={campo.id} className="space-y-4">
                        {ageField && isGuardianField && isMinorOrEqual19 ? (
                          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-3">
                            <p className="text-xs text-amber-200 font-medium">
                              Al tener 19 años o menos, es obligatorio ingresar el número de tu padre, madre o acudiente:
                            </p>
                            {fieldContent}
                          </div>
                        ) : (
                          fieldContent
                        )}

                        {isAgeField && isMinorOrEqual19 && !hasGuardianField && (
                          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                            <p className="text-xs text-amber-200 font-medium">
                              Al tener 19 años o menos, es obligatorio ingresar el número de tu padre, madre o acudiente:
                            </p>
                            <div className="space-y-1.5">
                              <label
                                htmlFor="field-telefonoAcudiente"
                                className="block text-xs font-bold uppercase tracking-wider text-slate-300"
                              >
                                Número del acudiente <span className="text-red-400">*</span>
                              </label>
                              <input
                                id="field-telefonoAcudiente"
                                type="tel"
                                required
                                placeholder="Ej: 6123-4567"
                                value={datos.telefonoAcudiente || ''}
                                onChange={(e) =>
                                  setDatos((p) => ({ ...p, telefonoAcudiente: e.target.value }))
                                }
                                className="w-full bg-slate-950/85 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Selección de Entradas */}
              {form.entradasConfig?.habilitado && (
                <div className="space-y-4 pt-5 border-t border-white/10">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                    {form.entradasConfig.tituloSeccion || 'Selección de entradas'}
                  </h2>

                  <div className="space-y-3">
                    {form.entradasConfig.categorias.map((cat) => {
                      const isLocked = cat.bloqueado || cat.precio === null || cat.precio === undefined;
                      const qty = isLocked ? 0 : cantidades[cat.id] || 0;

                      return (
                        <div
                          key={cat.id}
                          className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${
                            isLocked
                              ? 'bg-slate-950/40 border-slate-800/70 opacity-75'
                              : 'bg-slate-950/85 border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-sm text-white flex items-center gap-2">
                              {cat.nombre}
                              {isLocked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                            </div>
                            <div className="text-xs mt-0.5">
                              {isLocked ? (
                                <span className="text-amber-400/90 font-medium">
                                  Precio por confirmar (no disponible aún)
                                </span>
                              ) : (
                                <span className="text-emerald-400 font-bold">
                                  ${Number(cat.precio).toFixed(2)} c/u
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isLocked || qty <= 0}
                              onClick={() => updateCantidad(cat.id, -1, cat.maxPorCompra)}
                              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <input
                              type="number"
                              readOnly
                              value={qty}
                              aria-label={cat.nombre}
                              className="w-12 text-center bg-slate-900 border border-slate-800 rounded-xl py-1.5 text-sm font-bold text-white"
                            />
                            <button
                              type="button"
                              disabled={
                                isLocked ||
                                (remainingIndividualCap !== null &&
                                  totalEntradas >= remainingIndividualCap) ||
                                (cat.maxPorCompra !== undefined && qty >= cat.maxPorCompra)
                              }
                              onClick={() => updateCantidad(cat.id, 1, cat.maxPorCompra)}
                              className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-30 disabled:bg-slate-800 flex items-center justify-center text-slate-950 disabled:text-slate-500 cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center justify-between">
                    <span className="text-sm font-bold text-emerald-200">Monto total a pagar:</span>
                    <span className="text-2xl font-black text-emerald-400">
                      ${montoTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Información de Pago */}
              {form.pagoConfig?.habilitado && (
                <div className="space-y-4 pt-5 border-t border-white/10">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                    {form.pagoConfig.tituloSeccion || 'Información de pago'}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {form.pagoConfig.metodos.map((m) => {
                      const active = metodoPago === m.nombre;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMetodoPago(m.nombre)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-amber-500/15 border-amber-500 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="text-sm font-bold">{m.nombre}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {m.requiereComprobante ? 'Requiere comprobante' : 'Comprobante opcional'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedMetodoConfig?.instrucciones && (
                    <div className="text-xs bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-slate-300">
                      {selectedMetodoConfig.instrucciones}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Comprobante de pago{' '}
                      {selectedMetodoConfig?.requiereComprobante ? (
                        <span className="text-red-400">*</span>
                      ) : (
                        <span className="text-slate-400 font-normal lowercase">(opcional)</span>
                      )}
                    </label>
                    <label className="flex items-center justify-between bg-slate-950/85 border border-dashed border-slate-700 hover:border-amber-500 rounded-xl px-4 py-3 text-sm text-slate-300 cursor-pointer">
                      <span className="inline-flex items-center gap-2">
                        {comprobanteBase64 ? (
                          <FileCheck2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Upload className="w-4 h-4 text-amber-400" />
                        )}
                        {comprobanteNombre || 'Adjuntar imagen o PDF del comprobante'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={handleComprobanteFile}
                      />
                    </label>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{ backgroundColor: accent }}
                className="w-full py-3.5 rounded-2xl text-slate-950 font-black text-base shadow-xl inline-flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Enviando registro...' : 'Completar Registro'}
              </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
