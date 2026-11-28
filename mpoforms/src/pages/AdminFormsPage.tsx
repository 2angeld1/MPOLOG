import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Copy,
  ExternalLink,
  Edit3,
  Trash2,
  Users,
  QrCode,
  Power,
  X,
  Calendar,
  MapPin
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AdminLayout } from '../components/AdminLayout';
import { QrCodeBox } from '../components/QrCodeBox';
import { formsService } from '../services/api';
import type { DynamicForm } from '../types/forms';

export function AdminFormsPage() {
  const [forms, setForms] = useState<DynamicForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrModalForm, setQrModalForm] = useState<DynamicForm | null>(null);

  const loadForms = async () => {
    setLoading(true);
    try {
      const data = await formsService.list();
      setForms(data);
    } catch {
      toast.error('Error al cargar los formularios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForms();
  }, []);

  const getPublicUrl = (slug: string) => `${window.location.origin}/f/${slug}`;

  const handleCopyLink = (slug: string) => {
    navigator.clipboard.writeText(getPublicUrl(slug));
    toast.success('Enlace público copiado');
  };

  const handleToggleActive = async (form: DynamicForm) => {
    if (!form._id) return;
    try {
      await formsService.update(form._id, { activo: !form.activo });
      toast.success(form.activo ? 'Formulario desactivado' : 'Formulario activado');
      loadForms();
    } catch {
      toast.error('No se pudo cambiar el estado');
    }
  };

  const handleDelete = async (form: DynamicForm) => {
    if (!form._id) return;
    if (!window.confirm(`¿Eliminar "${form.titulo}" y todos sus registros? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await formsService.remove(form._id);
      toast.success('Formulario eliminado');
      loadForms();
    } catch {
      toast.error('No se pudo eliminar el formulario');
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Generador de Formularios
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Crea formularios dinámicos con portada, fondo, entradas calculadas, comprobantes y QR individual.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/escaner"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold border border-slate-700 transition-colors"
          >
            <QrCode className="w-4 h-4 text-amber-400" />
            Escanear QR
          </Link>
          <Link
            to="/admin/nuevo"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold shadow-lg shadow-amber-500/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Crear Formulario
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-9 h-9 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin" />
        </div>
      ) : forms.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-slate-800 flex items-center justify-center text-amber-400">
            <Plus className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-white">Aún no hay formularios</h2>
          <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
            Crea tu primer formulario dinámico (por ejemplo MENTOR FEST 2027) con campos ilimitados, cálculo de entradas y QRs individuales.
          </p>
          <Link
            to="/admin/nuevo"
            className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Crear primer formulario
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {forms.map((form) => (
            <div
              key={form._id}
              className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-xl"
            >
              {form.imagenPortada ? (
                <div className="h-36 w-full bg-slate-950 relative overflow-hidden">
                  <img
                    src={form.imagenPortada}
                    alt={form.titulo}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent" />
                </div>
              ) : (
                <div
                  className="h-3 w-full"
                  style={{ backgroundColor: form.colorAcento || '#f59e0b' }}
                />
              )}

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="text-lg font-bold text-white leading-snug">{form.titulo}</h3>
                    {form.organizador && (
                      <p className="text-xs text-amber-400 font-medium mt-0.5">{form.organizador}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                      form.activo
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {form.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                <div className="text-xs text-slate-400 space-y-1 mb-4">
                  <div className="font-mono text-slate-300 truncate">/f/{form.slug}</div>
                  {form.fechaEvento && (
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span className="truncate">{form.fechaEvento}</span>
                    </div>
                  )}
                  {form.lugarEvento && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span className="truncate">{form.lugarEvento}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 text-center mb-4">
                  <div>
                    <div className="text-base font-bold text-white">{form.stats?.totalRegistros ?? 0}</div>
                    <div className="text-[10px] uppercase text-slate-400">Envíos</div>
                  </div>
                  <div>
                    <div className="text-base font-bold text-amber-400">{form.stats?.totalTickets ?? 0}</div>
                    <div className="text-[10px] uppercase text-slate-400">QRs</div>
                  </div>
                  <div>
                    <div className="text-base font-bold text-emerald-400">
                      ${(form.stats?.totalRecaudado ?? 0).toFixed(2)}
                    </div>
                    <div className="text-[10px] uppercase text-slate-400">Total</div>
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                  <Link
                    to={`/admin/formularios/${form._id}/registros`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Registros
                  </Link>
                  <Link
                    to={`/admin/editar/${form._id}`}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
                    title="Editar"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(form.slug)}
                    className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                    title="Copiar enlace público"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrModalForm(form)}
                    className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 transition-colors cursor-pointer"
                    title="QR del formulario"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={`/f/${form.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                    title="Abrir formulario público"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(form)}
                    className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                    title={form.activo ? 'Desactivar' : 'Activar'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(form)}
                    className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors cursor-pointer"
                    title="Eliminar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {qrModalForm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-6 relative text-center">
            <button
              type="button"
              onClick={() => setQrModalForm(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white mb-1">{qrModalForm.titulo}</h3>
            <p className="text-xs text-slate-400 mb-5">
              Escanea este código para abrir el formulario de registro
            </p>
            <QrCodeBox
              value={getPublicUrl(qrModalForm.slug)}
              size={220}
              fileName={`formulario-${qrModalForm.slug}`}
              label={getPublicUrl(qrModalForm.slug)}
            />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
