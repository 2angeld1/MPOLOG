import axios from 'axios';
import type { DynamicForm, DynamicFormSubmission, TicketValidationResponse } from '../types/forms';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const TOKEN_KEY = 'mpoforms_token';
export const USER_KEY = 'mpoforms_user';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });

export const authService = {
  async login(email: string, password: string) {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  },

  async register(payload: { nombre: string; email: string; password: string; roles?: string[] }) {
    const { data } = await api.post('/auth/register', payload);
    return data;
  }
};

export const formsService = {
  async list(): Promise<DynamicForm[]> {
    const { data } = await api.get('/forms');
    return data;
  },

  async getById(id: string): Promise<DynamicForm> {
    const { data } = await api.get(`/forms/${id}`);
    return data;
  },

  async create(payload: Partial<DynamicForm>): Promise<DynamicForm> {
    const { data } = await api.post('/forms', payload);
    return data;
  },

  async update(id: string, payload: Partial<DynamicForm>): Promise<DynamicForm> {
    const { data } = await api.put(`/forms/${id}`, payload);
    return data;
  },

  async duplicate(
    id: string,
    payload: {
      titulo: string;
      slug?: string;
      organizador?: string;
      activo?: boolean;
      qrConfig?: {
        rangoHabilitado?: boolean;
        numeroMin?: number | null;
        numeroMax?: number | null;
      };
    }
  ): Promise<DynamicForm> {
    const { data } = await api.post(`/forms/${id}/duplicate`, payload);
    return data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/forms/${id}`);
  },

  async uploadAsset(base64Image: string, folder = 'mpoforms_assets'): Promise<string> {
    const { data } = await api.post('/forms/upload-asset', { image: base64Image, folder });
    return data.url;
  },

  async getSubmissions(id: string): Promise<{ formulario: DynamicForm; submissions: DynamicFormSubmission[] }> {
    const { data } = await api.get(`/forms/${id}/registros`);
    return data;
  },

  async deleteSubmission(submissionId: string): Promise<void> {
    await api.delete(`/forms/registros/${submissionId}`);
  },

  async getPublicForm(slug: string): Promise<DynamicForm> {
    const { data } = await api.get(`/forms/publico/${slug}`);
    return data;
  },

  async submitPublicForm(
    slug: string,
    payload: {
      datos: Record<string, any>;
      entradas: Record<string, number>;
      pago: { metodo?: string; comprobante?: string };
    }
  ) {
    const { data } = await api.post(`/forms/publico/${slug}/responder`, payload);
    return data;
  },

  async getPublicTicket(codigo: string): Promise<TicketValidationResponse> {
    const { data } = await api.get(`/forms/publico/ticket/${encodeURIComponent(codigo)}`);
    return data;
  },

  async inspectQr(codigo: string): Promise<TicketValidationResponse> {
    const { data } = await api.get(`/forms/validar/${encodeURIComponent(codigo)}`);
    return data;
  },

  async confirmQr(codigo: string) {
    const { data } = await api.post(`/forms/validar/${encodeURIComponent(codigo)}/confirmar`);
    return data;
  }
};
