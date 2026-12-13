import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  Search,
  Ticket,
  CreditCard,
  User,
  FileImage,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AdminLayout } from '../components/AdminLayout';
import { formsService } from '../services/api';
import type { TicketValidationResponse } from '../types/forms';
import { formatQrNumber } from '../utils/qrFormatting';

const extractTicketCode = (raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed.includes('/')) {
    return trimmed.split('/').filter(Boolean).pop()?.toUpperCase() || trimmed.toUpperCase();
  }
  return trimmed.toUpperCase();
};

export function QrValidatePage() {
  const { codigo: urlCodigo } = useParams<{ codigo?: string }>();
  const navigate = useNavigate();

  const [manualCode, setManualCode] = useState(urlCodigo || '');
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [data, setData] = useState<TicketValidationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [scanning, setScanning] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);

  const fetchTicket = async (codeRaw: string) => {
    const code = extractTicketCode(codeRaw);
    if (!code) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await formsService.inspectQr(code);
      setData(res);
      setManualCode(code);
    } catch (err: any) {
      setData(null);
      setErrorMsg(err?.response?.data?.message || 'Código QR no encontrado');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (urlCodigo) {
      fetchTicket(urlCodigo);
    }
  }, [urlCodigo]);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const startScanner = async () => {
    try {
      setScanning(true);
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          const code = extractTicketCode(decodedText);
          stopScanner();
          navigate(`/validar/${code}`);
          fetchTicket(code);
        },
        () => {}
      );
    } catch {
      setScanning(false);
      toast.error('No se pudo acceder a la cámara. Puedes ingresar el código manualmente.');
    }
  };

  const stopScanner = async () => {
    try {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop();
      }
    } catch {
      // ignore
    } finally {
      setScanning(false);
    }
  };

  const handleManualSearch = (e: FormEvent) => {
    e.preventDefault();
    const code = extractTicketCode(manualCode);
    if (!code) return;
    navigate(`/validar/${code}`);
    fetchTicket(code);
  };

  const handleConfirm = async () => {
    if (!data?.ticket.codigo) return;
    setConfirming(true);
    try {
      await formsService.confirmQr(data.ticket.codigo);
      toast.success('¡Entrada validada correctamente!');
      await fetchTicket(data.ticket.codigo);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'No se pudo validar el QR');
      await fetchTicket(data.ticket.codigo);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-amber-400" />
              Control Administrativo y Validación QR
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Escanea el QR individual del asistente o ingresa su código para verificar y validar su ingreso.
            </p>
          </div>

          {!scanning ? (
            <button
              type="button"
              onClick={startScanner}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Abrir Cámara
            </button>
          ) : (
            <button
              type="button"
              onClick={stopScanner}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-sm font-bold cursor-pointer"
            >
              <CameraOff className="w-4 h-4" />
              Detener Cámara
            </button>
          )}
        </div>

        {/* Scanner Viewport */}
        <div className={scanning ? 'bg-slate-900 border border-slate-800 rounded-2xl p-4' : 'hidden'}>
          <div id="qr-reader" className="w-full max-w-sm mx-auto rounded-xl overflow-hidden" />
        </div>

        {/* Manual Lookup */}
        <form onSubmit={handleManualSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ingresa el código del QR (ej: MENT-A1B2C3-01)"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white border border-slate-700 cursor-pointer"
          >
            Consultar
          </button>
        </form>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin" />
          </div>
        )}

        {errorMsg && !loading && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center space-y-2">
            <XCircle className="w-10 h-10 text-red-400 mx-auto" />
            <div className="text-base font-bold text-red-300">{errorMsg}</div>
          </div>
        )}

        {data && !loading && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            {/* Status Banner */}
            <div
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b ${
                data.ticket.usado
                  ? 'bg-red-500/15 border-red-500/30'
                  : 'bg-emerald-500/15 border-emerald-500/30'
              }`}
            >
              <div className="flex items-center gap-3">
                {data.ticket.usado ? (
                  <XCircle className="w-9 h-9 text-red-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-9 h-9 text-emerald-400 shrink-0" />
                )}
                <div>
                  <div
                    className={`text-lg font-black uppercase tracking-wide ${
                      data.ticket.usado ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {data.ticket.usado ? 'QR Ya Utilizado' : 'Entrada Válida'}
                  </div>
                  <div className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5">
                    {data.ticket.numeroQr !== undefined && (
                      <span className="font-mono font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        QR {formatQrNumber(data.ticket.numeroQr)}
                      </span>
                    )}
                    <span>
                      {data.formulario.titulo} •{' '}
                      <span className="font-mono font-bold">{data.ticket.codigo}</span>
                    </span>
                  </div>
                  {data.ticket.usado && data.ticket.fechaUso && (
                    <div className="text-xs text-red-200/80 mt-0.5">
                      Validado el {new Date(data.ticket.fechaUso).toLocaleString()} por{' '}
                      {data.ticket.validadoPorNombre || 'Staff'}
                    </div>
                  )}
                </div>
              </div>

              {!data.ticket.usado && (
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

            <div className="p-6 space-y-6">
              {/* Ticket Info */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] uppercase text-slate-400 font-bold">
                    Este código QR corresponde a
                  </div>
                  <div className="text-base font-bold text-amber-400">
                    {data.ticket.categoriaNombre} (Entrada {data.ticket.numero} de{' '}
                    {data.ticket.totalEnCompra})
                  </div>
                </div>
                <div className="text-xs text-slate-300 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
                  Ingresados en esta compra:{' '}
                  <span className="font-bold text-white">
                    {data.submission.ticketsResumen.usados} / {data.submission.ticketsResumen.total}
                  </span>
                </div>
              </div>

              {/* Comprador / Datos Esenciales */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-amber-400" />
                  Datos del Comprador / Registro
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.submission.datosResumen
                    .filter((d) => d.mostrarEnQr)
                    .map((d) => (
                      <div
                        key={d.campoId}
                        className="bg-slate-950/60 border border-slate-800 rounded-xl p-3"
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
              </div>

              {/* Entradas & Pago */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.submission.entradas.length > 0 && (
                  <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Ticket className="w-4 h-4 text-amber-400" />
                      Entradas en la Compra
                    </h3>
                    <div className="space-y-1.5">
                      {data.submission.entradas.map((e) => (
                        <div key={e.categoriaId} className="flex justify-between text-sm">
                          <span className="text-slate-300">{e.nombre}</span>
                          <span className="font-bold text-white">{e.cantidad}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-slate-800 flex justify-between text-sm font-bold">
                      <span className="text-slate-300">Monto total</span>
                      <span className="text-emerald-400">
                        ${data.submission.montoTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                {data.submission.pago?.metodo && (
                  <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-amber-400" />
                      Información de Pago
                    </h3>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Método:</span>
                      <span className="font-bold text-white">{data.submission.pago.metodo}</span>
                    </div>
                    {data.submission.pago.comprobanteUrl ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <FileImage className="w-3.5 h-3.5 text-amber-400" />
                            Comprobante de pago
                          </span>
                          <a
                            href={data.submission.pago.comprobanteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-amber-400 inline-flex items-center gap-1"
                          >
                            Abrir <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        {!data.submission.pago.comprobanteUrl.toLowerCase().includes('.pdf') && (
                          <img
                            src={data.submission.pago.comprobanteUrl}
                            alt="Comprobante"
                            className="w-full max-h-48 object-contain rounded-xl bg-slate-900 border border-slate-800"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">Sin comprobante adjunto</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
