import { Router } from 'express';
import { auth } from '../middleware/auth';
import {
    confirmTicketQr,
    createForm,
    deleteForm,
    deleteSubmission,
    duplicateForm,
    getFormById,
    getPublicFormBySlug,
    getPublicPassByCode,
    getPublicTicketByCode,
    inspectTicketQr,
    listForms,
    listSubmissionsByForm,
    submitPublicForm,
    updateForm,
    uploadFormAsset
} from '../controllers/dynamicFormController';

const router = Router();

// Rutas públicas (para asistentes / compradores)
router.get('/publico/:slug', getPublicFormBySlug);
router.post('/publico/:slug/responder', submitPublicForm);
router.get('/publico/pase/:codigoCompra', getPublicPassByCode);
router.get('/publico/ticket/:codigo', getPublicTicketByCode);

// Rutas administrativas y validación QR (requieren autenticación JWT)
router.use(auth);

router.post('/upload-asset', uploadFormAsset);
router.get('/validar/:codigo', inspectTicketQr);
router.post('/validar/:codigo/confirmar', confirmTicketQr);

router.get('/', listForms);
router.post('/', createForm);
router.get('/:id', getFormById);
router.post('/:id/duplicate', duplicateForm);
router.put('/:id', updateForm);
router.delete('/:id', deleteForm);
router.get('/:id/registros', listSubmissionsByForm);
router.delete('/registros/:submissionId', deleteSubmission);

export default router;
