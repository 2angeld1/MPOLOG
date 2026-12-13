import dotenv from 'dotenv';
dotenv.config({ path: '.env' }); // Forzar carga desde archivo .env local

import express from 'express';
import cors from 'cors';
import { connectDB } from './config/database';
import authRoutes from './routes/auth';
import conteoRoutes from './routes/conteo';
import reportesRoutes from './routes/reportes';
import eventoRoutes from './routes/evento';
import userRoutes from './routes/users';
import roleRoutes from './routes/roles';
import notificationRoutes from './routes/notificaciones';
import registroDetalladoRoutes from './routes/registroDetallado';
import dynamicFormsRoutes from './routes/dynamicForms';
import { createServer } from 'http';
import { initSocket } from './utils/socket';
import { seedRoles } from './seeders/roleSeeder';
import { seedUsers } from './seeders/userSeeder';
import { getTeenFormHtml, getMentorClubFormHtml, getCampamentoFormHtml, getConvencionFormHtml } from './utils/htmlForm';
import { getMensCampFormHtml } from './utils/mensCampFormHtml';
import { getPicnicFormHtml } from './utils/campamentoFormHtml';
import { getCarnetHtml } from './utils/carnetHtml';
import { getTablaNinosHtml, getCampamentoTableHtml, getConvencionTableHtml } from './utils/tablaHtml';
import { getMensCampTableHtml } from './utils/mensCampTableHtml';
import { getPicnicTableHtml } from './utils/campamentoTableHtml';
import PersonaDetallada from './models/PersonaDetallada';

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

// Initialize Socket.io
initSocket(httpServer);

// Middleware
app.use(cors({
    origin: (origin, callback) => {
        // Permitir localhost en cualquier puerto y dominios de producción
        const allowedOrigins = [
            'https://mpolog.vercel.app',
            'https://maranatha.up.railway.app',
            'https://mpolog.up.railway.app',
            'https://mpoforms.vercel.app',
            ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean) : [])
        ];

        if (!origin || origin.startsWith('http://localhost') || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));
// Aumentar el límite de tamaño para permitir imágenes en base64
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// simple request logger (antes de las rutas)
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// Conectar a MongoDB
connectDB().then(() => {
    seedRoles();
    seedUsers();
});

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/conteo', conteoRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/eventos', eventoRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/notificaciones', notificationRoutes);
app.use('/api/registro-detallado', registroDetalladoRoutes);
app.use('/api/forms', dynamicFormsRoutes);


// Ruta de registro público Campamento 2026 Consagrado (y alias para compatibilidad)
app.get(['/registro-picnic', '/registro-picnic-con-proposito', '/registro-teen', '/registro-imagen', '/registro-campamento-2026', '/registro-campamento-jovenes', '/registro-consagrado'], (req, res) => {
    res.send(getPicnicFormHtml());
});

// Ruta de registro público Mentor Club (Kids)
app.get('/registro-mentor-club', (req, res) => {
    res.send(getMentorClubFormHtml());
});

// Rutas de registro público Men in Black (Fogata de Hombres / Men's Camp / Ranger Chef)
app.get([
    '/registro-mens-camp', 
    '/registro-men-in-black', 
    '/registro-campamento-hombres', 
    '/registro-fogata-hombres', 
    '/registro-ranger-chef', 
    '/registro-ranger-chef/:categoria', 
    '/registro-ranger-chef-navegantes', 
    '/registro-ranger-chef-pioneros', 
    '/registro-ranger-chef-seguidores', 
    '/registro-ranger-chef-exploradores', 
    '/registro-campamento'
], (req, res) => {
    res.send(getMensCampFormHtml());
});

// Ruta de registro público Convención de Jóvenes (Juegos)
app.get('/registro-convencion', (req, res) => {
    res.send(getConvencionFormHtml());
});
app.get('/registro-juegos', (req, res) => {
    res.send(getConvencionFormHtml());
});

// Directorio HTML de Campamento 2026 Consagrado (Exclusivo)
app.get(['/directorio-picnic', '/directorio-picnic-con-proposito', '/directorio-teen', '/directorio-imagen', '/directorio-campamento-2026', '/directorio-campamento-jovenes', '/directorio-consagrado'], async (req, res) => {
    try {
        const personas = await PersonaDetallada.find({ 
            departamento: 'Campamento 2026' 
        }).sort({ createdAt: -1, nombre: 1 });
        const host = req.get('host') || 'localhost:5000';
        const protocol = req.protocol;
        const activeProtocol = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']) : protocol;
        const baseUrl = `${activeProtocol}://${host}`;

        res.send(getPicnicTableHtml(personas, baseUrl));
    } catch (error: any) {
        res.status(500).send(`<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Error del servidor</h1><p style="color: grey; text-align: center; font-family: sans-serif;">${error.message}</p>`);
    }
});

// Directorio HTML de Mentor Club (Kids) con QR
app.get('/directorio-mentor-club', async (req, res) => {
    try {
        const personas = await PersonaDetallada.find({ departamento: 'Kids' }).sort({ nombre: 1 });
        const host = req.get('host') || 'localhost:5000';
        const protocol = req.protocol;
        const activeProtocol = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']) : protocol;
        const baseUrl = `${activeProtocol}://${host}`;

        res.send(getTablaNinosHtml(personas, baseUrl));
    } catch (error: any) {
        res.status(500).send(`<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Error del servidor</h1><p style="color: grey; text-align: center; font-family: sans-serif;">${error.message}</p>`);
    }
});

// Directorio HTML de Men in Black (Fogata de Hombres / Men's Camp) (Exclusivo y Limpio)
app.get([
    '/directorio-mens-camp', 
    '/directorio-men-in-black', 
    '/directorio-campamento-hombres', 
    '/directorio-fogata-hombres', 
    '/directorio-ranger-chef', 
    '/directorio-campamento'
], async (req, res) => {
    try {
        const personas = await PersonaDetallada.find({ 
            departamento: 'Men in Black 2026' 
        }).sort({ createdAt: -1, nombre: 1 });
        const host = req.get('host') || 'localhost:5000';
        const protocol = req.protocol;
        const activeProtocol = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']) : protocol;
        const baseUrl = `${activeProtocol}://${host}`;

        res.send(getMensCampTableHtml(personas, baseUrl));
    } catch (error: any) {
        res.status(500).send(`<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Error del servidor</h1><p style="color: grey; text-align: center; font-family: sans-serif;">${error.message}</p>`);
    }
});

// Directorio Histórico del Campamento de Servidores (Consulta anterior)
app.get('/directorio-campamento-historico', async (req, res) => {
    try {
        const personas = await PersonaDetallada.find({ departamento: 'Campamento' }).sort({ createdAt: -1, nombre: 1 });
        const host = req.get('host') || 'localhost:5000';
        const protocol = req.protocol;
        const activeProtocol = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']) : protocol;
        const baseUrl = `${activeProtocol}://${host}`;

        res.send(getPicnicTableHtml(personas, baseUrl));
    } catch (error: any) {
        res.status(500).send(`<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Error del servidor</h1><p style="color: grey; text-align: center; font-family: sans-serif;">${error.message}</p>`);
    }
});

// Directorio HTML de Convención de Jóvenes (Juegos) con Tabs
app.get(['/directorio-convencion', '/directorio-juegos'], async (req, res) => {
    try {
        const personas = await PersonaDetallada.find({ 
            departamento: { $in: ['Convencion', 'Convención', 'Juegos'] } 
        }).sort({ createdAt: 1, nombre: 1 });
        const host = req.get('host') || 'localhost:5000';
        const protocol = req.protocol;
        const activeProtocol = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']) : protocol;
        const baseUrl = `${activeProtocol}://${host}`;

        res.send(getConvencionTableHtml(personas, baseUrl));
    } catch (error: any) {
        res.status(500).send(`<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Error del servidor</h1><p style="color: grey; text-align: center; font-family: sans-serif;">${error.message}</p>`);
    }
});

// Ruta pública de Carnet Digital para niños de Mentor Club (Kids)
app.get('/carnet/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const persona = await PersonaDetallada.findById(id);
        if (!persona) {
            return res.status(404).send('<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Carnet no encontrado</h1>');
        }
        const host = req.get('host') || 'localhost:5000';
        const protocol = req.protocol;

        // Manejar protocolo seguro detrás de proxies inversos (como Railway o Vercel)
        const activeProtocol = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']) : protocol;
        const carnetUrl = `${activeProtocol}://${host}/carnet/${id}`;

        res.send(getCarnetHtml(persona, carnetUrl));
    } catch (error: any) {
        res.status(500).send(`<h1 style="color: white; text-align: center; margin-top: 50px; font-family: sans-serif;">Error del servidor</h1><p style="color: grey; text-align: center; font-family: sans-serif;">${error.message}</p>`);
    }
});

// Ruta de prueba
app.get('/', (req, res) => {
    res.json({ message: 'API de Logística funcionando correctamente' });
});

httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
