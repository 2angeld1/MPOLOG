import { campamentoBannerBase64 } from './campamentoBannerBase64';

export const getCampamentoFormHtml = (): string => {
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Inscripción - Campamento 2026: Consagrado</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
    <style>
        :root {
            --primary: #f59e0b;
            --primary-dark: #d97706;
            --primary-light: #fbbf24;
            --primary-glow: rgba(245, 158, 11, 0.25);
            --bg-color: #0b0c10;
            --card-bg: #14151d;
            --card-inner: #1a1c26;
            --text-main: #f8fafc;
            --text-muted: #94a3b8;
            --text-subtle: #64748b;
            --border-color: #272a38;
            --border-highlight: #3b3f54;
            --success: #10b981;
            --success-glow: rgba(16, 185, 129, 0.25);
            --error: #ef4444;
            --badge-bg: rgba(245, 158, 11, 0.12);
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: 'Outfit', sans-serif;
            -webkit-tap-highlight-color: transparent;
        }

        body {
            background-color: var(--bg-color);
            color: var(--text-main);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 20px 14px 50px;
            position: relative;
            overflow-x: hidden;
        }

        /* Ambient blurred background image */
        body::before {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-image: url('${campamentoBannerBase64}');
            background-repeat: no-repeat;
            background-position: center top;
            background-size: cover;
            filter: blur(28px) brightness(0.22);
            transform: scale(1.12);
            pointer-events: none;
            z-index: 0;
        }

        /* Subtle dark vignette overlay */
        body::after {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: radial-gradient(circle at 50% 20%, rgba(245, 158, 11, 0.08) 0%, rgba(11, 12, 16, 0.78) 85%);
            pointer-events: none;
            z-index: 0;
        }

        .container {
            width: 100%;
            max-width: 620px;
            z-index: 1;
            position: relative;
        }

        /* Portada / Cover Banner */
        .banner-card {
            background: #000000;
            border: 1px solid var(--border-color);
            border-radius: 20px;
            overflow: hidden;
            margin-bottom: 16px;
            box-shadow: 0 12px 35px rgba(0, 0, 0, 0.7);
            text-align: center;
        }

        .banner-img-wrap {
            width: 100%;
            background: #000000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 0;
        }

        .banner-img {
            max-width: 100%;
            max-height: 380px;
            width: 100%;
            height: auto;
            object-fit: cover;
            display: block;
        }

        .camp-badge-wrap {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 6px 16px;
            background: rgba(245, 158, 11, 0.12);
            border: 1px solid rgba(245, 158, 11, 0.3);
            color: var(--primary-light);
            border-radius: 100px;
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.8px;
            margin-bottom: 12px;
            text-transform: uppercase;
        }

        .card {
            background: var(--card-bg);
            border: 1px solid var(--border-color);
            border-radius: 20px;
            padding: 26px 24px;
            margin-bottom: 18px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(10px);
        }

        .card-header {
            border-top: 6px solid var(--primary);
            text-align: center;
            position: relative;
            overflow: hidden;
        }

        .card-header::after {
            content: '';
            position: absolute;
            top: 0;
            left: 50%;
            transform: translateX(-50%);
            width: 250px;
            height: 100px;
            background: radial-gradient(circle, rgba(245, 158, 11, 0.15) 0%, transparent 70%);
            pointer-events: none;
        }

        h1 {
            font-size: 30px;
            font-weight: 900;
            color: #ffffff;
            margin-bottom: 6px;
            letter-spacing: -0.5px;
            line-height: 1.2;
            text-transform: uppercase;
        }

        h1 span {
            background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 50%, #ea580c 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }

        p.intro-text {
            font-size: 15px;
            color: #fbbf24;
            font-weight: 700;
            letter-spacing: 1.5px;
            text-transform: uppercase;
            margin-bottom: 20px;
        }

        .info-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 12px;
            margin: 16px 0 6px;
            text-align: left;
        }

        .info-box {
            background: var(--card-inner);
            border: 1px solid var(--border-color);
            border-radius: 14px;
            padding: 14px 16px;
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .info-box-icon {
            font-size: 26px;
            line-height: 1;
        }

        .info-box-content {
            flex: 1;
        }

        .info-box-title {
            font-size: 11.5px;
            text-transform: uppercase;
            font-weight: 700;
            color: var(--primary-light);
            letter-spacing: 0.6px;
            margin-bottom: 2px;
        }

        .info-box-val {
            font-size: 15px;
            font-weight: 800;
            color: var(--text-main);
            line-height: 1.3;
        }

        .payment-banner {
            background: linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(26, 28, 38, 0.8) 100%);
            border: 1px solid rgba(245, 158, 11, 0.35);
            border-radius: 14px;
            padding: 16px 18px;
            margin-top: 16px;
            text-align: left;
        }

        .payment-banner-title {
            font-size: 14px;
            font-weight: 800;
            color: var(--primary-light);
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 6px;
        }

        .payment-banner-body {
            font-size: 13.5px;
            color: var(--text-muted);
            line-height: 1.5;
        }

        .payment-banner-cost {
            display: inline-block;
            margin-top: 8px;
            background: rgba(245, 158, 11, 0.15);
            color: #fde68a;
            padding: 5px 12px;
            border-radius: 8px;
            font-weight: 800;
            font-size: 13px;
        }

        .input-group {
            margin-bottom: 20px;
        }

        label.field-label {
            display: block;
            font-size: 14px;
            font-weight: 700;
            color: #e2e8f0;
            margin-bottom: 8px;
        }

        .required-star {
            color: var(--primary);
            font-weight: 700;
        }

        input[type="text"],
        input[type="number"],
        input[type="tel"],
        select {
            width: 100%;
            padding: 13px 16px;
            border: 1.5px solid var(--border-color);
            background: var(--card-inner);
            border-radius: 12px;
            font-size: 15px;
            color: #ffffff;
            outline: none;
            transition: all 0.2s ease;
        }

        input[type="text"]:focus,
        input[type="number"]:focus,
        input[type="tel"]:focus,
        select:focus {
            background: #202330;
            border-color: var(--primary);
            box-shadow: 0 0 0 3px var(--primary-glow);
        }

        select option {
            background: #14151d;
            color: #ffffff;
        }

        .field-hint {
            font-size: 12px;
            color: var(--text-subtle);
            margin-top: 6px;
        }

        .minor-card {
            display: none;
            background: rgba(30, 33, 48, 0.6);
            border: 1.5px dashed rgba(245, 158, 11, 0.4);
            border-radius: 14px;
            padding: 18px 16px;
            margin: 16px 0 20px;
            animation: fadeIn 0.3s ease;
        }

        .minor-notice {
            display: flex;
            align-items: flex-start;
            gap: 10px;
            font-size: 13.5px;
            font-weight: 600;
            color: #fde68a;
            margin-bottom: 14px;
            line-height: 1.4;
        }

        .payment-box {
            background: var(--card-inner);
            border: 1px solid var(--border-color);
            border-radius: 16px;
            padding: 20px 18px;
            margin-top: 8px;
        }

        .upload-area {
            border: 2px dashed var(--border-highlight);
            border-radius: 14px;
            padding: 24px 16px;
            text-align: center;
            cursor: pointer;
            transition: all 0.2s ease;
            background: rgba(11, 12, 16, 0.4);
        }

        .upload-area:hover {
            border-color: var(--primary);
            background: rgba(245, 158, 11, 0.04);
        }

        .upload-icon {
            font-size: 32px;
            margin-bottom: 8px;
        }

        .upload-title {
            font-size: 14px;
            font-weight: 700;
            color: #ffffff;
            margin-bottom: 4px;
        }

        .upload-sub {
            font-size: 12px;
            color: var(--text-muted);
        }

        .files-list {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-top: 12px;
        }

        .file-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: #111218;
            border: 1px solid var(--border-color);
            border-radius: 10px;
            padding: 8px 12px;
            gap: 10px;
        }

        .file-item-left {
            display: flex;
            align-items: center;
            gap: 10px;
            overflow: hidden;
        }

        .file-item-name {
            font-size: 13px;
            font-weight: 600;
            color: #e2e8f0;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 250px;
        }

        .file-item-size {
            font-size: 11px;
            color: var(--text-subtle);
        }

        .file-item-del {
            background: none;
            border: none;
            color: var(--error);
            font-size: 18px;
            cursor: pointer;
            padding: 4px 8px;
            border-radius: 6px;
            transition: background 0.2s;
        }

        .file-item-del:hover {
            background: rgba(239, 68, 68, 0.1);
        }

        .btn-submit {
            width: 100%;
            background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 50%, #ea580c 100%);
            color: #0b0c10;
            border: none;
            border-radius: 12px;
            padding: 16px;
            font-size: 16px;
            font-weight: 800;
            cursor: pointer;
            transition: all 0.25s ease;
            box-shadow: 0 4px 15px rgba(245, 158, 11, 0.3);
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-top: 10px;
        }

        .btn-submit:hover:not(:disabled) {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(245, 158, 11, 0.45);
        }

        .btn-submit:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        .btn-secondary {
            background: var(--card-inner);
            border: 1.5px solid var(--border-color);
            color: var(--text-main);
            padding: 12px 24px;
            border-radius: 10px;
            font-size: 14px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s;
        }

        .btn-secondary:hover {
            background: #252837;
            border-color: var(--primary);
        }

        .feedback-state {
            display: none;
            text-align: center;
            padding: 40px 24px;
            animation: fadeIn 0.4s ease;
        }

        .success-icon-wrap {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            background: rgba(16, 185, 129, 0.15);
            border: 2px solid var(--success);
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 20px;
            box-shadow: 0 0 25px var(--success-glow);
        }

        .success-icon-wrap svg {
            width: 42px;
            height: 42px;
            stroke: var(--success);
            stroke-width: 2.5;
            fill: none;
        }

        .feedback-title {
            font-size: 26px;
            font-weight: 900;
            color: #ffffff;
            margin-bottom: 10px;
            text-transform: uppercase;
        }

        .feedback-desc {
            font-size: 15px;
            color: var(--text-muted);
            line-height: 1.6;
            margin-bottom: 24px;
        }

        .spinner {
            display: none;
            width: 22px;
            height: 22px;
            border: 3px solid rgba(11, 12, 16, 0.3);
            border-radius: 50%;
            border-top-color: #0b0c10;
            animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
            to { transform: rotate(360deg); }
        }

        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(8px); }
            to { opacity: 1; transform: translateY(0); }
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Portada Oficial -->
        <div class="banner-card">
            <div class="banner-img-wrap">
                <img src="${campamentoBannerBase64}" alt="Consagrado - La Santidad es mi Marca" class="banner-img">
            </div>
        </div>

        <div id="form-state">
            <div class="card card-header">
                <div class="camp-badge-wrap">
                    <span>🔥</span>
                    <span>Campamento 2026 • Inscripciones</span>
                </div>
                <h1>CAMPAMENTO <span>CONSAGRADO</span></h1>
                <p class="intro-text">
                    "La Santidad es mi Marca"
                </p>

                <div class="info-grid">
                    <div class="info-box">
                        <div class="info-box-icon">💵</div>
                        <div class="info-box-content">
                            <div class="info-box-title">Costo de Inscripción</div>
                            <div class="info-box-val">$30.00 por participante</div>
                        </div>
                    </div>

                    <div class="info-box">
                        <div class="info-box-icon">💳</div>
                        <div class="info-box-content">
                            <div class="info-box-title">Modalidad de Pago</div>
                            <div class="info-box-val">Pago Completo o Abonos</div>
                        </div>
                    </div>
                </div>

                <div class="payment-banner">
                    <div class="payment-banner-title">
                        <span>📲</span> Instrucciones para Transferencia o Yappy
                    </div>
                    <div class="payment-banner-body">
                        Realiza tu abono o pago completo a través de <strong>Yappy</strong> o transferencia bancaria y adjunta el comprobante (o comprobantes) en el formulario para apartar tu cupo.
                        <br>
                        <span class="payment-banner-cost">💰 Saldo inicial: $30.00 • Por cada pago se descontará de tu cuenta hasta quedar CANCELADO.</span>
                    </div>
                </div>
            </div>

            <!-- Formulario Principal -->
            <form id="registroForm">
                <div class="card">
                    <div class="input-group">
                        <label class="field-label" for="nombreCompleto">
                            Nombre y Apellido del Joven <span class="required-star">*</span>
                        </label>
                        <input type="text" id="nombreCompleto" name="nombreCompleto" placeholder="Ej: Daniel Antonio Pérez" required>
                    </div>

                    <div class="input-group">
                        <label class="field-label" for="edad">
                            Edad <span class="required-star">*</span>
                        </label>
                        <input type="number" id="edad" name="edad" min="5" max="99" placeholder="Ingresa tu edad (Ej: 17)" oninput="handleAgeCheck(this.value)" required>
                        <div class="field-hint">Si tienes menos de 19 años, se solicitarán los datos de tu padre o acudiente.</div>
                    </div>

                    <!-- Sección Dinámica si es Menor de 19 años -->
                    <div class="minor-card" id="minorCard">
                        <div class="minor-notice">
                            <span>👨‍👩‍👦</span>
                            <span>Al ser menor de 19 años, por favor ingresa los datos de tu padre, madre o acudiente:</span>
                        </div>

                        <div class="input-group" style="margin-bottom: 14px;">
                            <label class="field-label" for="nombreAcudiente">
                                Nombre completo del Padre o Acudiente <span class="required-star">*</span>
                            </label>
                            <input type="text" id="nombreAcudiente" name="nombreAcudiente" placeholder="Nombre del padre, madre o acudiente">
                        </div>

                        <div class="input-group" style="margin-bottom: 0;">
                            <label class="field-label" for="telefonoAcudiente">
                                Teléfono de Contacto del Padre o Acudiente <span class="required-star">*</span>
                            </label>
                            <input type="tel" id="telefonoAcudiente" name="telefonoAcudiente" placeholder="Ej: 6123-4567">
                        </div>
                    </div>

                    <div class="input-group">
                        <label class="field-label" for="telefono">
                            Teléfono de Contacto del Joven (WhatsApp) <span class="required-star">*</span>
                        </label>
                        <input type="tel" id="telefono" name="telefono" placeholder="Ej: 6123-4567" required>
                    </div>

                    <!-- Sección de Pago y Comprobantes -->
                    <div class="payment-box">
                        <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 14px; display: flex; align-items: center; gap: 8px;">
                            <span>🧾</span> Pago y Comprobante(s)
                        </div>

                        <div class="input-group">
                            <label class="field-label" for="montoAbono">
                                Monto a Pagar / Abonar ($) <span class="required-star">*</span>
                            </label>
                            <input type="number" id="montoAbono" name="montoAbono" step="0.01" min="1" max="30" value="30.00" placeholder="Ej: 15.00 o 30.00" required>
                            <div class="field-hint">Puedes pagar los $30.00 completos o un abono inicial. Tu saldo restante se actualizará en la lista.</div>
                        </div>

                        <div class="input-group">
                            <label class="field-label" for="metodoPago">
                                Método de Pago <span class="required-star">*</span>
                            </label>
                            <select id="metodoPago" name="metodoPago" required>
                                <option value="Yappy" selected>Yappy</option>
                                <option value="Transferencia">Transferencia Bancaria</option>
                                <option value="Efectivo">Efectivo / En persona</option>
                            </select>
                        </div>

                        <div class="input-group" style="margin-bottom: 0;">
                            <label class="field-label">
                                Adjuntar Comprobante(s) de Pago <span class="required-star">*</span>
                            </label>
                            <div class="upload-area" onclick="document.getElementById('fileInput').click()">
                                <div class="upload-icon">📤</div>
                                <div class="upload-title">Haz clic aquí para seleccionar tu(s) comprobante(s)</div>
                                <div class="upload-sub">Puedes adjuntar una o más fotos o PDFs (JPG, PNG, WEBP, PDF)</div>
                                <input type="file" id="fileInput" accept="image/*, .pdf" multiple style="display: none;" onchange="handleFilesSelected(this.files)">
                            </div>

                            <div class="files-list" id="filesList"></div>
                        </div>
                    </div>

                    <button type="submit" class="btn-submit" id="btnSubmit">
                        <span id="btnText">Enviar Inscripción 🔥</span>
                        <span class="spinner" id="btnSpinner"></span>
                    </button>
                </div>
            </form>
        </div>

        <!-- Success State -->
        <div id="successState" class="card feedback-state">
            <div class="success-icon-wrap">
                <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </div>
            <h2 class="feedback-title">¡Inscripción Exitosa!</h2>
            <p class="feedback-desc" id="successDesc">
                Tus datos y comprobante han sido registrados para el <strong>Campamento Consagrado 2026</strong>.
            </p>
            <div id="successSummary" style="background: #111218; border: 1px solid var(--border-color); border-radius: 14px; padding: 18px; text-align: left; max-width: 440px; margin: 0 auto 24px;"></div>
            <button class="btn-secondary" onclick="resetForm()">Registrar a otra persona</button>
        </div>
    </div>

    <script>
        const COSTO_TOTAL = 30.00;
        let selectedFiles = [];

        function handleAgeCheck(val) {
            const age = parseInt(val);
            const minorCard = document.getElementById('minorCard');
            const nombreAcudiente = document.getElementById('nombreAcudiente');
            const telefonoAcudiente = document.getElementById('telefonoAcudiente');

            if (!isNaN(age) && age < 19) {
                minorCard.style.display = 'block';
                nombreAcudiente.required = true;
                telefonoAcudiente.required = true;
            } else {
                minorCard.style.display = 'none';
                nombreAcudiente.required = false;
                telefonoAcudiente.required = false;
            }
        }

        function handleFilesSelected(files) {
            if (!files || files.length === 0) return;
            for (let i = 0; i < files.length; i++) {
                selectedFiles.push(files[i]);
            }
            renderFilesList();
        }

        function removeFile(index) {
            selectedFiles.splice(index, 1);
            renderFilesList();
        }

        function renderFilesList() {
            const container = document.getElementById('filesList');
            container.innerHTML = '';
            selectedFiles.forEach((file, idx) => {
                const item = document.createElement('div');
                item.className = 'file-item';
                
                const isImg = file.type.startsWith('image/');
                const icon = isImg ? '🖼️' : '📄';
                const sizeKb = (file.size / 1024).toFixed(1);

                item.innerHTML = 
                    '<div class="file-item-left">' +
                        '<span style="font-size: 20px;">' + icon + '</span>' +
                        '<div>' +
                            '<div class="file-item-name">' + file.name + '</div>' +
                            '<div class="file-item-size">' + sizeKb + ' KB</div>' +
                        '</div>' +
                    '</div>' +
                    '<button type="button" class="file-item-del" onclick="removeFile(' + idx + ')" title="Quitar archivo">&times;</button>';
                container.appendChild(item);
            });
        }

        function fileToBase64(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = () => resolve(reader.result);
                reader.onerror = error => reject(error);
            });
        }

        const form = document.getElementById('registroForm');
        const formState = document.getElementById('form-state');
        const successState = document.getElementById('successState');
        const btnSubmit = document.getElementById('btnSubmit');
        const btnText = document.getElementById('btnText');
        const btnSpinner = document.getElementById('btnSpinner');

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const edad = parseInt(document.getElementById('edad').value);
            let acudiente = '';
            let telAcudiente = '';

            if (edad < 19) {
                acudiente = document.getElementById('nombreAcudiente').value.trim();
                telAcudiente = document.getElementById('telefonoAcudiente').value.trim();
                if (!acudiente) {
                    alert('Por favor ingrese el nombre del acudiente al ser menor de 19 años.');
                    return;
                }
            }

            if (selectedFiles.length === 0) {
                alert('Debe adjuntar al menos un comprobante de pago.');
                return;
            }

            const montoAbono = parseFloat(document.getElementById('montoAbono').value) || 0;
            if (montoAbono <= 0) {
                alert('Ingrese un monto de abono válido.');
                return;
            }

            btnSpinner.style.display = 'block';
            btnText.style.display = 'none';
            btnSubmit.disabled = true;

            const nombreCompleto = document.getElementById('nombreCompleto').value.trim();
            const partes = nombreCompleto.split(' ');
            const nombre = partes[0] || 'Participante';
            const apellido = partes.length > 1 ? partes.slice(1).join(' ') : '.';
            const metodoPago = document.getElementById('metodoPago').value;

            try {
                const pagosArray = [];
                for (let i = 0; i < selectedFiles.length; i++) {
                    const base64 = await fileToBase64(selectedFiles[i]);
                    pagosArray.push({
                        monto: (i === 0) ? montoAbono : 0,
                        metodo: metodoPago,
                        comprobante: base64,
                        nota: 'Comprobante #' + (i + 1)
                    });
                }

                const payload = {
                    nombre: nombre,
                    apellido: apellido,
                    edad: edad || undefined,
                    adultoResponsable: (edad < 19) ? acudiente : undefined,
                    telefono: document.getElementById('telefono').value.trim(),
                    ministerio: (edad < 19 && telAcudiente) ? ('Tel. Acudiente: ' + telAcudiente) : undefined,
                    departamento: 'Campamento 2026',
                    costoTotal: COSTO_TOTAL,
                    montoPago: montoAbono,
                    metodoPago: metodoPago,
                    comprobantePago: pagosArray[0]?.comprobante,
                    pagos: pagosArray
                };

                const response = await fetch('/api/registro-detallado/publico', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    const saldoRestante = Math.max(0, COSTO_TOTAL - montoAbono);
                    const estadoText = saldoRestante <= 0 
                        ? '<span style="color: var(--success); font-weight: 800;">✅ CANCELADO (Totalmente Pagado)</span>' 
                        : '<span style="color: var(--primary); font-weight: 800;">⏳ ABONADO (Resta por pagar: $' + saldoRestante.toFixed(2) + ')</span>';

                    document.getElementById('successSummary').innerHTML =
                        '<div style="font-size: 13px; font-weight: 700; color: var(--primary-light); margin-bottom: 8px; text-transform: uppercase;">Resumen de tu Inscripción:</div>' +
                        '<div style="font-size: 14.5px; color: #ffffff; margin-bottom: 4px;"><strong>Participante:</strong> ' + nombre + ' ' + (apellido !== '.' ? apellido : '') + '</div>' +
                        '<div style="font-size: 14px; color: var(--text-muted); margin-bottom: 4px;"><strong>Monto Abonado:</strong> $' + montoAbono.toFixed(2) + ' (' + metodoPago + ')</div>' +
                        '<div style="font-size: 14px; color: var(--text-muted); margin-bottom: 8px;"><strong>Costo Total:</strong> $' + COSTO_TOTAL.toFixed(2) + '</div>' +
                        '<div style="font-size: 14px; padding-top: 8px; border-top: 1px solid var(--border-color);">' + estadoText + '</div>';

                    formState.style.display = 'none';
                    successState.style.display = 'block';
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                    const errData = await response.json();
                    throw new Error(errData.message || 'Error en el servidor al registrar.');
                }
            } catch (error) {
                console.error('Error registrando:', error);
                alert('Hubo un error al guardar tu registro: ' + error.message);
            } finally {
                btnSpinner.style.display = 'none';
                btnText.style.display = 'block';
                btnSubmit.disabled = false;
            }
        });

        function resetForm() {
            form.reset();
            selectedFiles = [];
            renderFilesList();
            document.getElementById('minorCard').style.display = 'none';
            successState.style.display = 'none';
            formState.style.display = 'block';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    </script>
</body>
</html>`;
};

export const getPicnicFormHtml = (): string => getCampamentoFormHtml();
