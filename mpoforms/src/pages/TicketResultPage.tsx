import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  QrCode,
  ShieldCheck,
  Ticket,
  User,
  XCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { formsService } from '../services/api';
import type { TicketValidationResponse } from '../types/forms';
import { formatQrNumber } from '../utils/qrFormatting';

export function TicketResultPage() {
  const { codigo } = useParams<{ codigo: string }>();
  const { token } = useAuth();

  const [data, setData] = useState<TicketValidationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirming, setConfirming] = useState(false);

  const loadTicket = async (code: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = token
        ? await formsService.inspectQr(code)
        : await formsService.getPublicTicket(code);
      setData(res);
      document.title = `${res.formulario?.titulo || 'Resultado QR'} | MPO Forms`;
    } catch (err: any) {
      setData(null);
      setErrorMsg(err?.response?.data?.message || 'Código QR no válido o no encontrado');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!codigo) {
      setErrorMsg('Código QR no especificado');
      setLoading(false);
      return;
    }
    loadTicket(codigo);
  }, [codigo, token]);

  const handleConfirm = async () => {
    if (!data?.ticket.codigo) return;
    setConfirming(true);
    try {
      await formsService.confirmQr(data.ticket.codigo);
      toast.success('¡Entrada validada correctamente!');
      await loadTicket(data.ticket.codigo);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'No se pudo validar el QR');
      await loadTicket(data.ticket.codigo);
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Cargando información del pase...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
          <div>
            <h1 className="text-xl font-bold text-white mb-1">Pase no encontrado</h1>
            <p className="text-sm text-slate-400">{errorMsg}</p>
          </div>
          {token && (
            <Link
              to="/admin/escaner"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold"
            >
              <QrCode className="w-4 h-4" />
              Volver al escáner
            </Link>
          )}
        </div>
      </div>
    );
  }

  const accent = data.formulario?.colorAcento || '#f59e0b';
  const bgStyle = data.formulario?.imagenFondo
    ? {
        backgroundImage: `linear-gradient(to bottom, rgba(2, 6, 23, 0.78), rgba(2, 6, 23, 0.96)), url(${data.formulario.imagenFondo})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      }
    : undefined;

  const visibleDatos = data.submission.datosResumen.filter((d) => d.mostrarEnQr);

  return (
    <div
      className="min-h-screen bg-slate-950 py-6 sm:py-10 px-4 flex justify-center items-start"
      style={bgStyle}
    >
      <div className="w-full max-w-2xl bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden">
        {data.formulario?.imagenPortada ? (
          <div className="w-full max-h-52 overflow-hidden bg-slate-950">
            <img
              src={data.formulario.imagenPortada}
              alt={data.formulario.titulo}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />
        )}

        {/* Banner de estado */}
        <div
          className={`p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b ${
            data.ticket.usado
              ? 'bg-red-500/15 border-red-500/30'
              : 'bg-emerald-500/15 border-emerald-500/30'
          }`}
        >
          <div className="flex items-center gap-3.5">
            {data.ticket.usado ? (
              <XCircle className="w-10 h-10 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-10 h-10 text-emerald-400 shrink-0" />
            )}
            <div>
              <div
                className={`text-lg font-black uppercase tracking-wide ${
                  data.ticket.usado ? 'text-red-300' : 'text-emerald-300'
                }`}
              >
                {data.ticket.usado ? 'Pase Ya Utilizado' : 'Pase Válido'}
              </div>
              <div className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5">
                {data.ticket.numeroQr !== undefined && (
                  <span className="font-mono font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    QR {formatQrNumber(data.ticket.numeroQr)}
                  </span>
                )}
                <span>
                  Código:{' '}
                  <span className="font-mono font-bold text-white">{data.ticket.codigo}</span>
                </span>
                <span>
                  • Compra:{' '}
                  <span className="font-mono text-amber-300">{data.submission.codigoCompra}</span>
                </span>
              </div>
              {data.ticket.usado && data.ticket.fechaUso && (
                <div className="text-xs text-red-200/80 mt-0.5">
                  Validado el {new Date(data.ticket.fechaUso).toLocaleString()}
                  {data.ticket.validadoPorNombre ? ` por ${data.ticket.validadoPorNombre}` : ''}
                </div>
              )}
            </div>
          </div>

          {token && !data.ticket.usado && (
            <button
              type="button"
              disabled={confirming}
              onClick={handleConfirm}
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black text-sm shadow-lg cursor-pointer shrink-0"
            >
              {confirming ? 'Validando...' : 'Validar Entrada'}
            </button>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Información del evento */}
          <div className="space-y-3">
            {data.formulario?.organizador && (
              <div className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-white/10 text-amber-300">
                {data.formulario.organizador}
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {data.formulario?.titulo}
            </h1>
            {(data.formulario?.fechaEvento ||
              data.formulario?.lugarEvento ||
              data.formulario?.horarioEvento) && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {data.formulario?.fechaEvento && (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="text-xs">
                      <div className="text-slate-400 uppercase text-[10px] font-bold">Fecha</div>
                      <div className="text-slate-100 font-semibold">{data.formulario.fechaEvento}</div>
                    </div>
                  </div>
                )}
                {data.formulario?.lugarEvento && (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="text-xs">
                      <div className="text-slate-400 uppercase text-[10px] font-bold">Lugar</div>
                      <div className="text-slate-100 font-semibold">{data.formulario.lugarEvento}</div>
                    </div>
                  </div>
                )}
                {data.formulario?.horarioEvento && (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="text-xs">
                      <div className="text-slate-400 uppercase text-[10px] font-bold">Horario</div>
                      <div className="text-slate-100 font-semibold">{data.formulario.horarioEvento}</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Detalle de la entrada */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase text-slate-400 font-bold">Categoría de entrada</div>
              <div className="text-base font-bold text-amber-400">
                {data.ticket.categoriaNombre} (Entrada {data.ticket.numero} de{' '}
                {data.ticket.totalEnCompra})
              </div>
            </div>
            <div className="text-xs text-slate-300 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
              Ingresados:{' '}
              <span className="font-bold text-white">
                {data.submission.ticketsResumen.usados} / {data.submission.ticketsResumen.total}
              </span>
            </div>
          </div>

          {/* Datos de la persona */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <User className="w-4 h-4 text-amber-400" />
              Información de la Persona
            </h2>
            {visibleDatos.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleDatos.map((d) => (
                  <div
                    key={d.campoId}
                    className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5"
                  >
                    <div className="text-[11px] text-slate-400 uppercase font-semibold">
                      {d.label}
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5 break-words">
                      {typeof d.valor === 'boolean'
                        ? d.valor
                          ? 'Sí'
                          : 'No'
                        : String(d.valor || '-')}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No hay datos personales configurados para mostrar.</p>
            )}
          </div>

          {/* Resumen de entradas / pago */}
          {(data.submission.entradas.length > 0 || data.submission.pago?.metodo) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {data.submission.entradas.length > 0 && (
                <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Ticket className="w-4 h-4 text-amber-400" />
                    Entradas
                  </h3>
                  <div className="space-y-1">
                    {data.submission.entradas.map((e) => (
                      <div key={e.categoriaId} className="flex justify-between text-sm">
                        <span className="text-slate-300">{e.nombre}</span>
                        <span className="font-bold text-white">{e.cantidad}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-800 flex justify-between text-sm font-bold">
                    <span className="text-slate-300">Total</span>
                    <span className="text-emerald-400">${data.submission.montoTotal.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {data.submission.pago?.metodo && (
                <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-amber-400" />
                    Pago
                  </h3>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Método:</span>
                    <span className="font-bold text-white">{data.submission.pago.metodo}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Pie de acción para staff */}
          <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span>MPO Forms • Resultado de verificación QR</span>
            {token ? (
              <Link
                to="/admin/escaner"
                className="inline-flex items-center gap-1.5 font-semibold text-amber-400 hover:text-amber-300"
              >
                <QrCode className="w-3.5 h-3.5" />
                Ir al escáner administrativo
              </Link>
            ) : (
              <Link
                to="/login"
                state={{ from: `/validar/${data.ticket.codigo}` }}
                className="inline-flex items-center gap-1.5 font-semibold text-amber-400 hover:text-amber-300"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Soy staff (iniciar sesión para validar)
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
