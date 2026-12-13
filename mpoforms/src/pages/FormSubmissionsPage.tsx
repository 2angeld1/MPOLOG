import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Search,
  Trash2,
  QrCode,
  FileImage,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AdminLayout } from '../components/AdminLayout';
import { formsService } from '../services/api';
import type { DynamicForm, DynamicFormSubmission } from '../types/forms';
import { formatQrNumber } from '../utils/qrFormatting';

export function FormSubmissionsPage() {
  const { id } = useParams<{ id: string }>();
  const [form, setForm] = useState<DynamicForm | null>(null);
  const [submissions, setSubmissions] = useState<DynamicFormSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await formsService.getSubmissions(id);
      setForm(data.formulario);
      setSubmissions(data.submissions);
    } catch {
      toast.error('Error al cargar los registros');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleDelete = async (submissionId: string) => {
    if (!window.confirm('¿Eliminar este registro de forma permanente?')) return;
    try {
      await formsService.deleteSubmission(submissionId);
      toast.success('Registro eliminado');
      loadData();
    } catch {
      toast.error('No se pudo eliminar');
    }
  };

  const filtered = submissions.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const inCode = s.codigoCompra.toLowerCase().includes(q);
    const inDatos = s.datosResumen.some((d) => String(d.valor).toLowerCase().includes(q));
    const inTickets = s.tickets.some(
      (t) =>
        t.codigo.toLowerCase().includes(q) ||
        (t.numeroQr !== undefined &&
          (String(t.numeroQr).includes(q) || formatQrNumber(t.numeroQr).toLowerCase().includes(q)))
    );
    return inCode || inDatos || inTickets;
  });

  const totalRecaudado = submissions.reduce((acc, s) => acc + (s.montoTotal || 0), 0);
  const totalTickets = submissions.reduce((acc, s) => acc + s.tickets.length, 0);
  const totalUsados = submissions.reduce(
    (acc, s) => acc + s.tickets.filter((t) => t.usado).length,
    0
  );

  const handleExportCsv = () => {
    if (!form || filtered.length === 0) return;

    const fieldHeaders = form.campos.map((c) => c.label);
    const ticketHeaders = form.entradasConfig?.habilitado
      ? form.entradasConfig.categorias.map((c) => `Entradas: ${c.nombre}`)
      : [];

    const headers = [
      'Código Compra',
      'Fecha',
      ...fieldHeaders,
      ...ticketHeaders,
      'Monto Total',
      'Método Pago',
      'Comprobante',
      'Números QR',
      'QRs Validados'
    ];

    const escapeCell = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filtered.map((s) => {
      const fieldVals = form.campos.map((c) => {
        const val = s.datos?.[c.id];
        return typeof val === 'boolean' ? (val ? 'Sí' : 'No') : val ?? '';
      });

      const ticketVals = form.entradasConfig?.habilitado
        ? form.entradasConfig.categorias.map((cat) => {
            const match = s.entradas.find((e) => e.categoriaId === cat.id);
            return match ? match.cantidad : 0;
          })
        : [];

      const usados = s.tickets.filter((t) => t.usado).length;
      const qrLabels = s.tickets
        .map((t) => (t.numeroQr !== undefined ? `${formatQrNumber(t.numeroQr)} (${t.codigo})` : t.codigo))
        .join(' | ');

      return [
        s.codigoCompra,
        new Date(s.createdAt).toLocaleString(),
        ...fieldVals,
        ...ticketVals,
        s.montoTotal.toFixed(2),
        s.pago?.metodo || '',
        s.pago?.comprobanteUrl || '',
        qrLabels,
        `${usados}/${s.tickets.length}`
      ]
        .map(escapeCell)
        .join(',');
    });

    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `registros-${form.slug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Registros: {form?.titulo || '...'}
            </h1>
            <p className="text-xs text-slate-400 font-mono">/f/{form?.slug}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/escaner"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700"
          >
            <QrCode className="w-4 h-4 text-amber-400" />
            Validar QR
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Envíos totales</div>
          <div className="text-2xl font-bold text-white mt-1">{submissions.length}</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">QRs generados</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{totalTickets}</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Ingresos validados</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {totalUsados} / {totalTickets}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Monto recaudado</div>
          <div className="text-2xl font-bold text-white mt-1">${totalRecaudado.toFixed(2)}</div>
        </div>
      </div>

      <div className="mb-4 relative max-w-md">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, teléfono o código QR..."
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-400">
          No se encontraron registros.
        </div>
      ) : (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-slate-950 text-slate-400 uppercase text-[11px] border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Código</th>
                  <th className="p-3.5">Datos</th>
                  {form?.entradasConfig?.habilitado && <th className="p-3.5">Entradas</th>}
                  {form?.pagoConfig?.habilitado && <th className="p-3.5">Pago</th>}
                  <th className="p-3.5">QRs Individuales</th>
                  <th className="p-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filtered.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-800/30 align-top">
                    <td className="p-3.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-amber-400">{s.codigoCompra}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(s.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="p-3.5 space-y-1 min-w-[220px]">
                      {s.datosResumen.map((d) => (
                        <div key={d.campoId} className="text-xs">
                          <span className="text-slate-400">{d.label}: </span>
                          {d.tipo === 'file' && d.valor ? (
                            <button
                              type="button"
                              onClick={() => setPreviewUrl(String(d.valor))}
                              className="text-amber-400 underline cursor-pointer"
                            >
                              Ver archivo
                            </button>
                          ) : (
                            <span className="text-slate-100 font-medium">
                              {typeof d.valor === 'boolean' ? (d.valor ? 'Sí' : 'No') : String(d.valor || '-')}
                            </span>
                          )}
                        </div>
                      ))}
                    </td>

                    {form?.entradasConfig?.habilitado && (
                      <td className="p-3.5 min-w-[170px] space-y-1">
                        {s.entradas
                          .filter((e) => e.cantidad > 0)
                          .map((e) => (
                            <div key={e.categoriaId} className="text-xs text-slate-200">
                              <span className="font-bold text-white">{e.cantidad}×</span> {e.nombre}{' '}
                              <span className="text-slate-400">(${e.subtotal.toFixed(2)})</span>
                            </div>
                          ))}
                        <div className="text-xs font-bold text-emerald-400 pt-1">
                          Total: ${s.montoTotal.toFixed(2)}
                        </div>
                      </td>
                    )}

                    {form?.pagoConfig?.habilitado && (
                      <td className="p-3.5 whitespace-nowrap space-y-1.5">
                        <div className="text-xs font-semibold text-white">{s.pago?.metodo || '-'}</div>
                        {s.pago?.comprobanteUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewUrl(s.pago.comprobanteUrl!)}
                            className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                          >
                            <FileImage className="w-3.5 h-3.5" />
                            Ver comprobante
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">Sin comprobante</span>
                        )}
                      </td>
                    )}

                    <td className="p-3.5 min-w-[190px] space-y-1">
                      {s.tickets.map((t) => (
                        <div key={t.codigo} className="flex items-center gap-2 text-xs">
                          {t.numeroQr !== undefined && (
                            <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                              {formatQrNumber(t.numeroQr)}
                            </span>
                          )}
                          <Link
                            to={`/validar/${t.codigo}`}
                            className="font-mono text-slate-300 hover:text-amber-400 underline"
                          >
                            {t.codigo}
                          </Link>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              t.usado
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {t.usado ? 'Usado' : 'Válido'}
                          </span>
                        </div>
                      ))}
                    </td>

                    <td className="p-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleDelete(s._id)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                        title="Eliminar registro"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full p-4 relative">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-white">Comprobante / Archivo</span>
              <div className="flex items-center gap-3">
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-amber-400 inline-flex items-center gap-1"
                >
                  Abrir original <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewUrl(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            {previewUrl.toLowerCase().includes('.pdf') ? (
              <iframe src={previewUrl} className="w-full h-[65vh] rounded-xl bg-white" title="Comprobante" />
            ) : (
              <img
                src={previewUrl}
                alt="Comprobante"
                className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-950"
              />
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
