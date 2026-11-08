import { mensCampBannerBase64 } from './mensCampBannerBase64';

export const getMensCampTableHtml = (personas: any[], baseUrl: string): string => {
    const normalizeText = (str: string = '') => 
        str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    const COSTO_DEF = 15.00;

    let totalRecaudado = 0;
    let totalPorCobrar = 0;
    let countCancelados = 0;
    let countPendientes = 0;

    personas.forEach(p => {
        const costo = (p.costoTotal !== undefined && p.costoTotal !== null) ? Number(p.costoTotal) : COSTO_DEF;
        let pagado = 0;
        if (p.pagos && Array.isArray(p.pagos) && p.pagos.length > 0) {
            pagado = p.pagos.reduce((s: number, pago: any) => s + (Number(pago.monto) || 0), 0);
        } else if (p.montoPago !== undefined && p.montoPago !== null) {
            pagado = Number(p.montoPago) || 0;
        }

        const saldo = Math.max(0, costo - pagado);
        totalRecaudado += pagado;
        totalPorCobrar += saldo;
        if (saldo <= 0) {
            countCancelados++;
        } else {
            countPendientes++;
        }
    });

    const rowsHtml = personas.map((p, idx) => {
        const costo = (p.costoTotal !== undefined && p.costoTotal !== null) ? Number(p.costoTotal) : COSTO_DEF;
        let pagado = 0;
        const pagosList = (p.pagos && Array.isArray(p.pagos)) ? p.pagos : [];
        if (pagosList.length > 0) {
            pagado = pagosList.reduce((s: number, pago: any) => s + (Number(pago.monto) || 0), 0);
        } else if (p.montoPago !== undefined && p.montoPago !== null) {
            pagado = Number(p.montoPago) || 0;
        }

        const saldo = Math.max(0, costo - pagado);
        const esCancelado = saldo <= 0;
        const statusBadge = esCancelado 
            ? '<span class="status-badge badge-cancelado">✅ CANCELADO</span>'
            : '<span class="status-badge badge-pendiente">⏳ RESTA: $' + saldo.toFixed(2) + '</span>';

        const esMenor19 = !p.edad || p.edad < 19;
        const acudienteNombre = p.adultoResponsable || p.nombrePadres || '';
        let acudienteDisplay = '-';
        if (esMenor19) {
            if (acudienteNombre) {
                acudienteDisplay = '<strong>' + acudienteNombre + '</strong>' + (p.ministerio ? '<br><small style="color: var(--text-muted);">' + p.ministerio + '</small>' : '');
            } else {
                acudienteDisplay = '<span style="color: var(--text-muted);">Sin acudiente reg.</span>';
            }
        } else {
            acudienteDisplay = '<span class="badge-mayor">👤 Mayor (19+)</span>';
        }

        const telefono = p.telefono || '-';
        const fechaStr = p.createdAt ? new Date(p.createdAt).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

        let compCount = pagosList.filter((x: any) => !!x.comprobante).length;
        if (compCount === 0 && p.comprobantePago) compCount = 1;

        let comprobanteBtn = '<span style="color: var(--text-muted); font-size: 13px;">-</span>';
        if (compCount > 0) {
            comprobanteBtn = '<button class="comprobante-btn" onclick="openRecibosModal(' + idx + ')">📎 Ver Recibos (' + compCount + ')</button>';
        }

        const searchTerms = normalizeText(p.nombre + ' ' + (p.apellido || '') + ' ' + (p.edad || '') + ' ' + acudienteNombre + ' ' + telefono + ' ' + (esCancelado ? 'cancelado' : 'pendiente resta'));
        const pJson = JSON.stringify(p).replace(/'/g, "&apos;").replace(/"/g, "&quot;");

        return '<tr data-cancelado="' + esCancelado + '" data-menor="' + esMenor19 + '" data-search="' + searchTerms + '">' +
            '<td style="text-align: center; font-weight: 700; color: var(--text-muted);">' + (idx + 1) + '</td>' +
            '<td><strong>' + p.nombre + ' ' + (p.apellido && p.apellido !== '.' ? p.apellido : '') + '</strong></td>' +
            '<td style="text-align: center; font-weight: 600;">' + (p.edad || '-') + '</td>' +
            '<td><a href="tel:' + telefono + '" style="color: inherit; text-decoration: none; font-weight: 600;">' + telefono + '</a></td>' +
            '<td>' + acudienteDisplay + '</td>' +
            '<td style="text-align: center; font-weight: 600;">$' + costo.toFixed(2) + '</td>' +
            '<td style="text-align: center; font-weight: 700; color: #10b981;">$' + pagado.toFixed(2) + '</td>' +
            '<td style="text-align: center; font-weight: 700; color: ' + (esCancelado ? '#10b981' : '#facc15') + ';">$' + saldo.toFixed(2) + '</td>' +
            '<td style="text-align: center;">' + statusBadge + '</td>' +
            '<td style="text-align: center; vertical-align: middle;">' + comprobanteBtn + '</td>' +
            '<td style="font-size: 12.5px; color: var(--text-muted);">' + fechaStr + '</td>' +
            '<td style="text-align: center; vertical-align: middle; white-space: nowrap;">' +
                '<button class="action-btn abono-btn" title="Registrar Abono" onclick="openAbonoModal(\'' + p._id + '\', \'' + (p.nombre + ' ' + (p.apellido || '')).replace(/'/g, "\\'") + '\', ' + saldo + ')">➕</button>' +
                '<button class="action-btn edit-btn" title="Editar" onclick="openEditModal(\'' + p._id + '\', \'' + pJson + '\')">✏️</button>' +
                '<button class="action-btn delete-btn" title="Eliminar" onclick="deleteRecord(\'' + p._id + '\')">🗑️</button>' +
            '</td>' +
        '</tr>';
    }).join('');

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Directorio - Men in Black: Fogata de Hombres 2026</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
    <script src="https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js"></script>
    <style>
        :root {
            --primary: #facc15;
            --primary-dark: #ca8a04;
            --primary-light: #fef08a;
            --primary-glow: rgba(250, 204, 21, 0.28);
            --bg-color: #0a0a0c;
            --card-bg: #121318;
            --card-inner: #191a22;
            --text-main: #f8fafc;
            --text-dark: #ffffff;
            --text-muted: #94a3b8;
            --border-color: #262835;
            --border-highlight: #3b3f54;
            --success: #10b981;
            --error: #ef4444;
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
            padding: 24px 16px 60px;
            position: relative;
            overflow-x: hidden;
        }

        body::before {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-image: url('${mensCampBannerBase64}');
            background-repeat: no-repeat;
            background-position: center top;
            background-size: cover;
            filter: blur(35px) brightness(0.18);
            transform: scale(1.1);
            pointer-events: none;
            z-index: 0;
        }

        body::after {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: radial-gradient(circle at 50% 20%, rgba(250, 204, 21, 0.05) 0%, rgba(10, 10, 12, 0.85) 80%);
            pointer-events: none;
            z-index: 0;
        }

        .container {
            width: 100%;
            max-width: 1320px;
            margin: 0 auto;
            position: relative;
            z-index: 1;
        }

        .header-card {
            background: var(--card-bg);
            border: 1px solid var(--border-color);
            border-top: 6px solid var(--primary);
            border-radius: 16px;
            padding: 22px 24px;
            margin-bottom: 20px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 16px;
        }

        .header-left {
            display: flex;
            align-items: center;
            gap: 16px;
        }

        .header-icon {
            width: 58px;
            height: 58px;
            border-radius: 14px;
            background: rgba(250, 204, 21, 0.12);
            border: 1.5px solid rgba(250, 204, 21, 0.4);
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            box-shadow: 0 0 15px rgba(250, 204, 21, 0.2);
            flex-shrink: 0;
        }

        .header-icon img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        h1 {
            font-size: 24px;
            font-weight: 900;
            color: #ffffff;
            text-transform: uppercase;
            letter-spacing: -0.5px;
            line-height: 1.2;
        }

        .subtitle {
            font-size: 13.5px;
            color: var(--text-muted);
            margin-top: 4px;
        }

        .header-actions {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }

        .btn-link-action {
            background: var(--card-inner);
            border: 1.5px solid var(--border-color);
            color: #e2e8f0;
            padding: 10px 16px;
            border-radius: 10px;
            font-size: 13.5px;
            font-weight: 700;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            transition: all 0.2s;
            cursor: pointer;
        }

        .btn-link-action:hover {
            background: #232635;
            border-color: var(--primary);
            color: #ffffff;
        }

        .export-btn {
            background: linear-gradient(135deg, #fef08a 0%, #facc15 50%, #ca8a04 100%);
            color: #0a0a0c;
            border: none;
            padding: 10px 18px;
            border-radius: 10px;
            font-size: 13.5px;
            font-weight: 800;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            transition: all 0.2s;
            box-shadow: 0 4px 15px rgba(250, 204, 21, 0.25);
            text-transform: uppercase;
        }

        .export-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(250, 204, 21, 0.4);
        }

        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
            gap: 14px;
            margin-bottom: 20px;
        }

        .stat-card {
            background: var(--card-bg);
            border: 1px solid var(--border-color);
            border-radius: 14px;
            padding: 18px 20px;
            display: flex;
            align-items: center;
            gap: 14px;
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
        }

        .stat-icon {
            width: 48px;
            height: 48px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
        }

        .stat-label {
            font-size: 12.5px;
            font-weight: 700;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        .stat-val {
            font-size: 22px;
            font-weight: 900;
            color: var(--text-main);
            margin-top: 2px;
        }

        .controls-card {
            background: var(--card-bg);
            border: 1px solid var(--border-color);
            border-radius: 14px;
            padding: 16px 20px;
            margin-bottom: 20px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            flex-wrap: wrap;
        }

        .search-box {
            position: relative;
            flex: 1;
            min-width: 260px;
        }

        .search-icon {
            position: absolute;
            left: 14px;
            top: 50%;
            transform: translateY(-50%);
            color: var(--text-muted);
            font-size: 16px;
        }

        .search-input {
            width: 100%;
            padding: 10px 14px 10px 40px;
            border: 1.5px solid var(--border-color);
            background: var(--card-inner);
            border-radius: 10px;
            font-size: 14px;
            color: #ffffff;
            outline: none;
            transition: all 0.2s;
        }

        .search-input:focus {
            border-color: var(--primary);
            box-shadow: 0 0 0 3px var(--primary-glow);
        }

        .filter-tabs {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
        }

        .tab-btn {
            background: var(--card-inner);
            border: 1px solid var(--border-color);
            color: var(--text-muted);
            padding: 8px 14px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s;
        }

        .tab-btn:hover {
            color: #ffffff;
            border-color: var(--primary);
        }

        .tab-btn.active {
            background: rgba(250, 204, 21, 0.15);
            border-color: var(--primary);
            color: var(--primary-light);
        }

        .table-card {
            background: var(--card-bg);
            border: 1px solid var(--border-color);
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
        }

        .table-wrapper {
            overflow-x: auto;
            max-width: 100%;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
            font-size: 14px;
        }

        th {
            background: #161720;
            color: var(--primary-light);
            font-weight: 800;
            font-size: 12.5px;
            text-transform: uppercase;
            letter-spacing: 0.6px;
            padding: 14px 16px;
            border-bottom: 2px solid var(--border-color);
            white-space: nowrap;
        }

        td {
            padding: 13px 16px;
            border-bottom: 1px solid #1a1c28;
            color: #cbd5e1;
            vertical-align: middle;
        }

        tr:hover td {
            background: rgba(250, 204, 21, 0.02);
            color: #ffffff;
        }

        .status-badge {
            display: inline-block;
            padding: 4px 10px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 800;
            text-align: center;
            letter-spacing: 0.4px;
            white-space: nowrap;
        }

        .badge-cancelado {
            background: rgba(16, 185, 129, 0.15);
            color: #34d399;
            border: 1px solid rgba(16, 185, 129, 0.3);
        }

        .badge-pendiente {
            background: rgba(250, 204, 21, 0.15);
            color: #fef08a;
            border: 1px solid rgba(250, 204, 21, 0.35);
        }

        .badge-mayor {
            background: rgba(59, 130, 246, 0.12);
            color: #60a5fa;
            border: 1px solid rgba(59, 130, 246, 0.25);
            padding: 2px 8px;
            border-radius: 6px;
            font-size: 11.5px;
            font-weight: 700;
        }

        .comprobante-btn {
            background: rgba(250, 204, 21, 0.1);
            border: 1px solid rgba(250, 204, 21, 0.3);
            color: #fef08a;
            padding: 5px 10px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s;
            white-space: nowrap;
        }

        .comprobante-btn:hover {
            background: var(--primary);
            color: #0a0a0c;
        }

        .action-btn {
            background: var(--card-inner);
            border: 1px solid var(--border-color);
            color: #cbd5e1;
            padding: 6px 9px;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
            transition: all 0.2s;
            margin: 0 2px;
        }

        .action-btn:hover {
            border-color: var(--primary);
            color: #ffffff;
            transform: translateY(-1px);
        }

        .abono-btn:hover {
            background: rgba(16, 185, 129, 0.15);
            border-color: #10b981;
            color: #34d399;
        }

        .edit-btn:hover {
            background: rgba(250, 204, 21, 0.15);
            border-color: var(--primary);
            color: var(--primary-light);
        }

        .delete-btn:hover {
            background: rgba(239, 68, 68, 0.15);
            border-color: #ef4444;
            color: #f87171;
        }

        /* Modals */
        .modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.85);
            backdrop-filter: blur(8px);
            display: none;
            align-items: center;
            justify-content: center;
            z-index: 1000;
            padding: 16px;
        }

        .modal-box {
            background: var(--card-bg);
            border: 1.5px solid var(--border-color);
            border-top: 5px solid var(--primary);
            border-radius: 16px;
            padding: 24px;
            width: 100%;
            max-width: 520px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8);
            max-height: 90vh;
            overflow-y: auto;
        }

        .modal-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 20px;
            padding-bottom: 12px;
            border-bottom: 1px solid var(--border-color);
        }

        .modal-title {
            font-size: 18px;
            font-weight: 800;
            color: #ffffff;
        }

        .close-btn {
            background: none;
            border: none;
            color: var(--text-muted);
            font-size: 24px;
            cursor: pointer;
            line-height: 1;
        }

        .close-btn:hover { color: #ffffff; }

        .modal-group {
            margin-bottom: 16px;
        }

        .modal-label {
            display: block;
            font-size: 13px;
            font-weight: 700;
            color: #cbd5e1;
            margin-bottom: 6px;
        }

        .modal-input {
            width: 100%;
            padding: 11px 14px;
            border: 1.5px solid var(--border-color);
            background: var(--card-inner);
            border-radius: 10px;
            font-size: 14px;
            color: #ffffff;
            outline: none;
        }

        .modal-input:focus {
            border-color: var(--primary);
        }

        .btn-modal-save {
            width: 100%;
            background: linear-gradient(135deg, #fef08a 0%, #facc15 50%, #ca8a04 100%);
            color: #0a0a0c;
            border: none;
            border-radius: 10px;
            padding: 13px;
            font-size: 15px;
            font-weight: 800;
            cursor: pointer;
            text-transform: uppercase;
            margin-top: 10px;
        }

        .recibo-card {
            background: var(--card-inner);
            border: 1px solid var(--border-color);
            border-radius: 12px;
            padding: 14px;
            margin-bottom: 12px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
        }

        .recibo-info-title {
            font-size: 14.5px;
            font-weight: 800;
            color: #34d399;
        }

        .recibo-info-sub {
            font-size: 12px;
            color: var(--text-muted);
            margin-top: 3px;
        }

        .recibo-thumb {
            width: 55px;
            height: 55px;
            border-radius: 8px;
            object-fit: cover;
            border: 1px solid var(--border-color);
            cursor: pointer;
            background: #000000;
        }

        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Header -->
        <div class="header-card">
            <div class="header-left">
                <div class="header-icon">
                    <img src="${mensCampBannerBase64}" alt="Men in Black">
                </div>
                <div>
                    <h1>Directorio Men in Black 2026</h1>
                    <div class="subtitle">"Hombres Reales • Tiempos Reales • Propósitos Reales" • Fogata de Hombres • Control de pagos y estado de cuenta</div>
                </div>
            </div>

            <div class="header-actions">
                <a href="${baseUrl}/registro-mens-camp" target="_blank" class="btn-link-action">
                    <span>➕</span> Nuevo Registro
                </a>
                <button class="export-btn" onclick="exportToExcel()">
                    <span>📊</span> Exportar a Excel
                </button>
            </div>
        </div>

        <!-- Metric stats -->
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(59, 130, 246, 0.15); color: #60a5fa;">🏕️</div>
                <div>
                    <div class="stat-label">Total Inscritos</div>
                    <div class="stat-val">${personas.length}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(16, 185, 129, 0.15); color: #34d399;">💰</div>
                <div>
                    <div class="stat-label">Total Recaudado</div>
                    <div class="stat-val" style="color: #34d399;">$${totalRecaudado.toFixed(2)}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(250, 204, 21, 0.15); color: #facc15;">⏳</div>
                <div>
                    <div class="stat-label">Saldo por Cobrar</div>
                    <div class="stat-val" style="color: #facc15;">$${totalPorCobrar.toFixed(2)}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(16, 185, 129, 0.15); color: #34d399;">✅</div>
                <div>
                    <div class="stat-label">Cancelados (100%)</div>
                    <div class="stat-val" style="color: #34d399;">${countCancelados}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(239, 68, 68, 0.15); color: #f87171;">⚠️</div>
                <div>
                    <div class="stat-label">Con Saldo Pendiente</div>
                    <div class="stat-val" style="color: #f87171;">${countPendientes}</div>
                </div>
            </div>
        </div>

        <!-- Controls -->
        <div class="controls-card">
            <div class="search-box">
                <span class="search-icon">🔍</span>
                <input type="text" id="searchInput" class="search-input" placeholder="Buscar por nombre, teléfono, acudiente..." oninput="filterTable()">
            </div>

            <div class="filter-tabs">
                <button class="tab-btn active" onclick="setFilter('todos', this)">Todos (${personas.length})</button>
                <button class="tab-btn" onclick="setFilter('cancelados', this)">✅ Cancelados (${countCancelados})</button>
                <button class="tab-btn" onclick="setFilter('pendientes', this)">⏳ Con Saldo (${countPendientes})</button>
                <button class="tab-btn" onclick="setFilter('menores', this)">👦 Menores (&lt;19)</button>
            </div>
        </div>

        <!-- Table -->
        <div class="table-card">
            <div class="table-wrapper">
                <table id="mainTable">
                    <thead>
                        <tr>
                            <th style="width: 50px; text-align: center;">#</th>
                            <th>Participante</th>
                            <th style="text-align: center;">Edad</th>
                            <th>Teléfono WhatsApp</th>
                            <th>Padre / Acudiente</th>
                            <th style="text-align: center;">Costo</th>
                            <th style="text-align: center;">Abonado</th>
                            <th style="text-align: center;">Saldo</th>
                            <th style="text-align: center;">Estado</th>
                            <th style="text-align: center;">Comprobante(s)</th>
                            <th>Fecha Reg.</th>
                            <th style="text-align: center;">Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="tableBody">
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>

            <div id="noResultsState" style="display: none; padding: 40px; text-align: center; color: var(--text-muted);">
                No se encontraron participantes con el criterio de búsqueda.
            </div>
        </div>
    </div>

    <!-- Modal Registrar Nuevo Abono -->
    <div class="modal-overlay" id="abonoModal">
        <div class="modal-box">
            <div class="modal-header">
                <div class="modal-title">➕ Registrar Abono a Cuenta</div>
                <button class="close-btn" onclick="closeAbonoModal()">&times;</button>
            </div>

            <form id="abonoForm">
                <input type="hidden" id="abonoId">
                <div style="background: var(--card-inner); padding: 12px 16px; border-radius: 10px; border: 1px solid var(--border-color); margin-bottom: 16px;">
                    <div style="font-size: 13px; color: var(--text-muted);">Participante:</div>
                    <div id="abonoNombre" style="font-size: 16px; font-weight: 800; color: #ffffff;"></div>
                    <div id="abonoSaldoInfo" style="font-size: 13px; font-weight: 700; color: var(--primary); margin-top: 4px;"></div>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Monto del Abono ($) *</label>
                    <input type="number" step="0.01" min="1" id="abonoMonto" class="modal-input" placeholder="Ej: 7.50 o 15.00" required>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Método de Pago *</label>
                    <select id="abonoMetodo" class="modal-input" required>
                        <option value="Yappy" selected>Yappy</option>
                        <option value="Transferencia">Transferencia Bancaria</option>
                        <option value="Efectivo">Efectivo</option>
                    </select>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Comprobante de Pago (Foto o PDF) *</label>
                    <input type="file" id="abonoFile" class="modal-input" accept="image/*, .pdf" required>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Nota o Referencia (Opcional)</label>
                    <input type="text" id="abonoNota" class="modal-input" placeholder="Ej: Abono de quincena / Ref 1234">
                </div>

                <button type="submit" class="btn-modal-save" id="btnSaveAbono">Guardar Abono</button>
            </form>
        </div>
    </div>

    <!-- Modal Visor de Todos los Recibos -->
    <div class="modal-overlay" id="recibosModal">
        <div class="modal-box" style="max-width: 600px;">
            <div class="modal-header">
                <div class="modal-title" id="recibosModalTitle">Historial de Pagos y Comprobantes</div>
                <button class="close-btn" onclick="closeRecibosModal()">&times;</button>
            </div>
            <div id="recibosContainer"></div>
        </div>
    </div>

    <!-- Modal Editar Registro -->
    <div class="modal-overlay" id="editModal">
        <div class="modal-box">
            <div class="modal-header">
                <div class="modal-title">✏️ Editar Participante</div>
                <button class="close-btn" onclick="closeEditModal()">&times;</button>
            </div>

            <form id="editForm">
                <input type="hidden" id="editId">

                <div class="modal-group">
                    <label class="modal-label">Nombre</label>
                    <input type="text" id="editNombre" class="modal-input" required>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Apellido</label>
                    <input type="text" id="editApellido" class="modal-input" required>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Edad</label>
                    <input type="number" id="editEdad" class="modal-input" required>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Teléfono WhatsApp</label>
                    <input type="tel" id="editTelefono" class="modal-input" required>
                </div>

                <div class="modal-group">
                    <label class="modal-label">Nombre del Padre o Acudiente (si &lt;19)</label>
                    <input type="text" id="editAcudiente" class="modal-input">
                </div>

                <div class="modal-group">
                    <label class="modal-label">Costo Total de Inscripción ($)</label>
                    <input type="number" step="0.01" id="editCostoTotal" class="modal-input" required>
                </div>

                <button type="submit" class="btn-modal-save">Guardar Cambios</button>
            </form>
        </div>
    </div>

    <script>
        const baseUrl = '${baseUrl}';
        const personasList = ${JSON.stringify(personas).replace(/</g, '\\u003c')};
        let currentFilter = 'todos';

        function filterTable() {
            const query = (document.getElementById('searchInput').value || '').toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").trim();
            const rows = document.querySelectorAll('#tableBody tr');
            let visibleCount = 0;

            rows.forEach(row => {
                const rowSearch = row.getAttribute('data-search') || '';
                const isCancelado = row.getAttribute('data-cancelado') === 'true';
                const isMenor = row.getAttribute('data-menor') === 'true';

                let matchFilter = true;
                if (currentFilter === 'cancelados') matchFilter = isCancelado;
                else if (currentFilter === 'pendientes') matchFilter = !isCancelado;
                else if (currentFilter === 'menores') matchFilter = isMenor;

                const matchQuery = !query || rowSearch.includes(query);

                if (matchFilter && matchQuery) {
                    row.style.display = '';
                    visibleCount++;
                } else {
                    row.style.display = 'none';
                }
            });

            document.getElementById('noResultsState').style.display = (visibleCount === 0 && rows.length > 0) ? 'block' : 'none';
        }

        function setFilter(type, btn) {
            currentFilter = type;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            filterTable();
        }

        function openAbonoModal(id, nombre, saldo) {
            document.getElementById('abonoId').value = id;
            document.getElementById('abonoNombre').textContent = nombre;
            document.getElementById('abonoSaldoInfo').textContent = 'Saldo pendiente actual: $' + parseFloat(saldo).toFixed(2);
            document.getElementById('abonoMonto').value = (saldo > 0) ? saldo.toFixed(2) : '15.00';
            document.getElementById('abonoModal').style.display = 'flex';
        }

        function closeAbonoModal() {
            document.getElementById('abonoModal').style.display = 'none';
            document.getElementById('abonoForm').reset();
        }

        function fileToBase64(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = () => resolve(reader.result);
                reader.onerror = error => reject(error);
            });
        }

        document.getElementById('abonoForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('abonoId').value;
            const monto = parseFloat(document.getElementById('abonoMonto').value);
            const metodo = document.getElementById('abonoMetodo').value;
            const nota = document.getElementById('abonoNota').value.trim();
            const fileInput = document.getElementById('abonoFile');
            const file = fileInput.files[0];

            if (!file) {
                alert('Debe adjuntar el comprobante del abono.');
                return;
            }

            const btnSave = document.getElementById('btnSaveAbono');
            btnSave.disabled = true;
            btnSave.textContent = 'Guardando...';

            try {
                const base64 = await fileToBase64(file);
                const response = await fetch(baseUrl + '/api/registro-detallado/publico/' + id + '/abono', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        monto,
                        metodo,
                        nota,
                        comprobante: base64
                    })
                });

                if (response.ok) {
                    location.reload();
                } else {
                    const err = await response.json();
                    alert('Error al registrar abono: ' + (err.message || 'Error en el servidor'));
                }
            } catch (err) {
                alert('Error de conexión al registrar abono.');
            } finally {
                btnSave.disabled = false;
                btnSave.textContent = 'Guardar Abono';
            }
        });

        function openRecibosModal(personIdx) {
            const person = personasList[personIdx];
            if (!person) return;

            document.getElementById('recibosModalTitle').textContent = 'Recibos: ' + person.nombre + ' ' + (person.apellido || '');
            const container = document.getElementById('recibosContainer');
            container.innerHTML = '';

            const pagos = person.pagos || [];
            if (pagos.length === 0 && person.comprobantePago) {
                pagos.push({
                    monto: person.montoPago || 15,
                    metodo: person.metodoPago || 'Yappy',
                    comprobante: person.comprobantePago,
                    fecha: person.createdAt,
                    nota: 'Pago de registro'
                });
            }

            if (pagos.length === 0) {
                container.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 20px;">No hay comprobantes registrados.</div>';
            } else {
                pagos.forEach((p, idx) => {
                    const card = document.createElement('div');
                    card.className = 'recibo-card';
                    const fechaStr = p.fecha ? new Date(p.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-';
                    const isPdf = p.comprobante && p.comprobante.endsWith('.pdf');
                    
                    let thumbHtml = '';
                    if (p.comprobante) {
                        thumbHtml = '<a href="' + p.comprobante + '" target="_blank" title="Abrir archivo original">' +
                            (isPdf 
                                ? '<div style="width: 55px; height: 55px; border-radius: 8px; background: #e11d48; color: white; display: flex; align-items: center; justify-content: center; font-size: 24px;">📄</div>'
                                : '<img src="' + p.comprobante + '" class="recibo-thumb" alt="Comprobante">') +
                        '</a>';
                    }

                    card.innerHTML = 
                        '<div>' +
                            '<div class="recibo-info-title">Abono #' + (idx + 1) + ': $' + (parseFloat(p.monto) || 0).toFixed(2) + '</div>' +
                            '<div class="recibo-info-sub">Método: <strong>' + (p.metodo || 'Yappy') + '</strong> • Fecha: ' + fechaStr + '</div>' +
                            (p.nota ? '<div class="recibo-info-sub" style="color: #cbd5e1;">Nota: ' + p.nota + '</div>' : '') +
                        '</div>' +
                        thumbHtml;
                    container.appendChild(card);
                });
            }

            document.getElementById('recibosModal').style.display = 'flex';
        }

        function closeRecibosModal() {
            document.getElementById('recibosModal').style.display = 'none';
        }

        let currentRecord = null;
        function openEditModal(id, dataStr) {
            currentRecord = JSON.parse(dataStr);
            document.getElementById('editId').value = id;
            document.getElementById('editNombre').value = currentRecord.nombre || '';
            document.getElementById('editApellido').value = currentRecord.apellido || '';
            document.getElementById('editEdad').value = currentRecord.edad || '';
            document.getElementById('editTelefono').value = currentRecord.telefono || '';
            document.getElementById('editAcudiente').value = currentRecord.adultoResponsable || currentRecord.nombrePadres || '';
            document.getElementById('editCostoTotal').value = (currentRecord.costoTotal !== undefined) ? currentRecord.costoTotal : 15;
            document.getElementById('editModal').style.display = 'flex';
        }

        function closeEditModal() {
            document.getElementById('editModal').style.display = 'none';
        }

        document.getElementById('editForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('editId').value;
            const payload = {
                ...currentRecord,
                nombre: document.getElementById('editNombre').value.trim(),
                apellido: document.getElementById('editApellido').value.trim(),
                edad: parseInt(document.getElementById('editEdad').value) || undefined,
                telefono: document.getElementById('editTelefono').value.trim(),
                adultoResponsable: document.getElementById('editAcudiente').value.trim() || undefined,
                costoTotal: parseFloat(document.getElementById('editCostoTotal').value) || 15,
                departamento: currentRecord.departamento || 'Men in Black 2026'
            };

            try {
                const response = await fetch(baseUrl + '/api/registro-detallado/publico/' + id, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (response.ok) {
                    location.reload();
                } else {
                    alert('Error al actualizar el registro');
                }
            } catch (e) {
                alert('Error de conexión al actualizar');
            }
        });

        async function deleteRecord(id) {
            if (confirm('¿Está seguro de que desea eliminar este registro de Men in Black?')) {
                try {
                    const response = await fetch(baseUrl + '/api/registro-detallado/publico/' + id, {
                        method: 'DELETE'
                    });
                    if (response.ok) {
                        location.reload();
                    } else {
                        alert('Error al eliminar el registro');
                    }
                } catch (e) {
                    alert('Error de conexión al eliminar');
                }
            }
        }

        function exportToExcel() {
            if (!personasList || personasList.length === 0) {
                alert('No hay inscritos para exportar');
                return;
            }

            const exportData = personasList.map((p, idx) => {
                const costo = (p.costoTotal !== undefined && p.costoTotal !== null) ? Number(p.costoTotal) : 15;
                let pagado = 0;
                const pagos = p.pagos || [];
                if (pagos.length > 0) {
                    pagado = pagos.reduce((s, pago) => s + (Number(pago.monto) || 0), 0);
                } else if (p.montoPago !== undefined) {
                    pagado = Number(p.montoPago) || 0;
                }
                const saldo = Math.max(0, costo - pagado);
                const esMenor = !p.edad || p.edad < 19;

                return {
                    '#': idx + 1,
                    'Nombre': p.nombre || '',
                    'Apellido': (p.apellido && p.apellido !== '.') ? p.apellido : '',
                    'Edad': p.edad || '',
                    'Condición': esMenor ? 'Menor (<19)' : 'Mayor (19+)',
                    'Teléfono': p.telefono || '',
                    'Padre / Acudiente': esMenor ? (p.adultoResponsable || p.nombrePadres || '') : 'N/A',
                    'Teléfono Acudiente': esMenor ? (p.ministerio || '') : 'N/A',
                    'Costo Total ($)': costo,
                    'Total Abonado ($)': pagado,
                    'Saldo Pendiente ($)': saldo,
                    'Estado': saldo <= 0 ? 'CANCELADO' : 'PENDIENTE',
                    'Comprobantes Adjuntos': pagos.length || (p.comprobantePago ? 1 : 0),
                    'Fecha de Registro': p.createdAt ? new Date(p.createdAt).toLocaleDateString() : ''
                };
            });

            const worksheet = XLSX.utils.json_to_sheet(exportData);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Men in Black 2026');
            XLSX.writeFile(workbook, 'Directorio_Men_in_Black_2026.xlsx');
        }
    </script>
</body>
</html>`;
};

export const getRangerChefTableHtml = (personas: any[], baseUrl: string): string => getMensCampTableHtml(personas, baseUrl);
