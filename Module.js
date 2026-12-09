// ============================================================================
// PILOT · Аналитика: страница отчёта BLE (панель вместо окна)
// ============================================================================

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    version: '3.7.4',

    BASE: 'https://optix34.github.io/evg_reys/',

    CLIENTS: {
        '1065': { name: 'ЗЕНИТ-АВТОТРАНС' },
        '1163': { name: 'СЕВТРАНСТРЕСТ' }
    },

    initModule: function () {
        var me = this;

        me.accountId = null;
        me.clientName = '';
        me.report = null;
        me.page = null;
        me.hostEl = null;

        me.dateField = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 45, flex: 1, format: 'Y-m-d',
            value: new Date(new Date().getTime() - 86400000)
        });

        me.clientCombo = Ext.create('Ext.form.field.ComboBox', {
            fieldLabel: l('Клиент'), labelWidth: 55, anchor: '100%', editable: false,
            emptyText: l('определяется автоматически'),
            displayField: 'label', valueField: 'id',
            store: Ext.create('Ext.data.Store', {
                fields: ['id', 'label'],
                data: [
                    { id: '1065', label: '1065 · ЗЕНИТ-АВТОТРАНС' },
                    { id: '1163', label: '1163 · СЕВТРАНСТРЕСТ' }
                ]
            }),
            listeners: {
                change: function (f, v) {
                    if (!v) return;
                    me.accountId = String(v);
                    me.clientName = (me.CLIENTS[me.accountId] || {}).name || (l('Договор') + ' ' + v);
                    me.updateStatus();
                    if (me.pageVisible()) me.loadReport();
                }
            }
        });

        me.statusText = Ext.create('Ext.Component', { cls: 'pt3-status', html: '' });

        me.startPanel = Ext.create('Ext.panel.Panel', {
            layout: 'fit', border: false, cls: 'pt3-start',
            dockedItems: [{
                xtype: 'toolbar', dock: 'top', cls: 'pt3-toolbar',
                items: [
                    me.dateField,
                    {
                        text: l('Открыть отчёт'), iconCls: 'fa fa-table-list', cls: 'pt-btn-primary',
                        handler: function () { me.openReport(); }
                    },
                    '->',
                    { xtype: 'tbtext', cls: 'pt-version', text: 'v' + me.version }
                ]
            }],
            items: [{
                xtype: 'panel', border: false, bodyPadding: 12, cls: 'pt3-start-body',
                items: [
                    { xtype: 'component', cls: 'pt3-title', html: l('BLE-отчёт по маршрутам') },
                    me.clientCombo,
                    { xtype: 'component', cls: 'pt3-gap', html: '' },
                    me.statusText,
                    {
                        xtype: 'component', cls: 'pt3-hint',
                        html: '<div class="pt3-hint-inner">' +
                            l('Отчёт строится по меткам на конечных. Показываются только маршруты вашего договора.') +
                            '</div>'
                    },
                    {
                        xtype: 'button', text: l('Определить клиента заново'), margin: '10 0 0 0',
                        iconCls: 'fa fa-rotate',
                        handler: function () { me.detectClient(true); }
                    }
                ]
            }]
        });

        me.navTab = Ext.create('Pilot.utils.LeftBarPanel', {
            title: l('Аналитика'),
            iconCls: 'fa fa-clipboard-list',
            iconAlign: 'top',
            minimized: false,
            width: 420,
            layout: 'fit',
            items: [me.startPanel]
        });
        me.navTab.map_frame = null;

        if (!window.skeleton || !skeleton.navigation) {
            Ext.log('passenger_transit: skeleton not found');
            return;
        }

        skeleton.navigation.add(me.navTab);

        if (skeleton.header && skeleton.header.insert) {
            skeleton.header.insert(6, {
                xtype: 'button',
                cls: 'header_tool passenger_transit-header-btn',
                iconCls: 'fa fa-clipboard-list',
                tooltip: l('Аналитика: BLE-отчёт по маршрутам'),
                handler: function () { skeleton.navigation.setActiveTab(me.navTab); },
                scope: me
            });
        }

        if (skeleton.navigation.on) {
            skeleton.navigation.on('tabchange', function (tabPanel, newTab) {
                if (newTab === me.navTab) me.openReport();
                else me.hideReport();
            });
        }

        me.detectClient();

        setTimeout(function () {
            try {
                if (skeleton.navigation.getActiveTab && skeleton.navigation.getActiveTab() === me.navTab) {
                    me.openReport();
                }
            } catch (e) { /* ignore */ }
        }, 400);
    },

    pageVisible: function () {
        return !!(this.overlayEl && this.overlayEl.isVisible && this.overlayEl.isVisible());
    },

    // ------------------------------------------------------------------
    // Клиент
    // ------------------------------------------------------------------
    readGlobalAccount: function () {
        try {
            var gc = window.global_conf;
            if (!gc) return null;
            var conf = gc.conf || gc;
            var id = conf.account_id || conf.accountId;
            if (!id && conf.account && typeof conf.account === 'object') {
                id = conf.account.id || conf.account.account_id;
            }
            if (id) return String(id);
        } catch (e) { /* ignore */ }
        return null;
    },

    collectOrgIds: function (data) {
        var ids = [];
        function walk(node) {
            if (!node) return;
            if (Ext.isArray(node)) { Ext.each(node, walk); return; }
            if (typeof node !== 'object') return;
            if (node.orgid && ids.indexOf(String(node.orgid)) < 0) ids.push(String(node.orgid));
            if (Ext.isArray(node.children)) Ext.each(node.children, walk);
        }
        walk(data);
        return ids;
    },

    detectClient: function (force) {
        var me = this;
        if (me.accountId && !force) { me.updateStatus(); return; }
        me.statusText.update('<div class="pt3-status-inner">' + l('Определяем клиента…') + '</div>');

        var accId = me.readGlobalAccount();
        if (accId) {
            me.detectedIds = [accId];
            me.applyClient(accId);
            return;
        }

        Ext.Ajax.request({
            url: '/ax/tree.php',
            params: { vehs: 1, lat: 1, lon: 1, state: 1 },
            timeout: 30000,
            success: function (resp) {
                var data = null;
                try { data = Ext.decode(resp.responseText); } catch (e) { data = null; }
                var ids = me.collectOrgIds(data);
                me.detectedIds = ids;
                var pick = null;
                for (var i = 0; i < ids.length; i++) {
                    if (me.CLIENTS[ids[i]]) { pick = ids[i]; break; }
                }
                if (!pick) pick = ids.length ? ids[0] : null;
                if (!pick) { me.setUnknownClient(l('не удалось определить договор')); return; }
                me.applyClient(pick);
            },
            failure: function () { me.setUnknownClient(l('дерево объектов недоступно')); }
        });
    },

    applyClient: function (id) {
        var me = this;
        me.accountId = String(id);
        me.clientName = (me.CLIENTS[me.accountId] || {}).name || (l('Договор') + ' ' + id);
        me.updateStatus();
        if (me.pageVisible()) me.loadReport();
    },

    setUnknownClient: function (why) {
        var me = this;
        me.accountId = null;
        me.statusText.update('<div class="pt3-status-inner pt3-warn">' +
            Ext.String.htmlEncode(why) + '. ' + l('Выберите клиента вручную.') + '</div>');
    },

    updateStatus: function () {
        var me = this;
        if (!me.accountId) return;
        var known = !!me.CLIENTS[me.accountId];
        var ids = (me.detectedIds || []).join(', ');
        me.statusText.update('<div class="pt3-status-inner">' +
            l('Клиент') + ': <b>' + Ext.String.htmlEncode(me.clientName) + '</b>' +
            ' <span class="pt3-badge">ID ' + me.accountId + '</span>' +
            (known ? '' : ' <span class="pt3-warn">' + l('нет данных отчёта') + '</span>') +
            (ids ? '<div class="pt3-ids">' + l('orgid из дерева') + ': ' + Ext.String.htmlEncode(ids) + '</div>' : '') +
            '</div>');
    },

    // ------------------------------------------------------------------
    // Страница
    // ------------------------------------------------------------------
    openReport: function () {
        var me = this;
        me.ensurePage();
        if (!me.mountPage()) {
            me.statusText.update('<div class="pt3-status-inner pt3-warn">' +
                l('Не удалось разместить страницу отчёта') + '</div>');
            return;
        }
        me.overlayEl.show();
        if (!me.accountId) { me.pendingOpen = true; me.detectClient(); return; }
        me.loadReport();
    },

    hideReport: function () {
        if (this.overlayEl) this.overlayEl.hide();
    },

    // высота шапки PILOT — страница начинается под ней
    headerHeight: function () {
        try {
            if (window.skeleton && skeleton.header && skeleton.header.getEl) {
                var h = skeleton.header.getEl().getHeight();
                if (h && h > 20) return h;
            }
        } catch (e) { /* ignore */ }
        return 48;
    },

    // подключаем свои стили, если PILOT их не загрузил
    injectStyles: function () {
        var me = this;
        if (me._cssInjected || document.getElementById('pt3-styles')) return;
        me._cssInjected = true;
        try {
            Ext.Ajax.request({
                url: me.BASE + 'style.css',
                timeout: 20000,
                success: function (resp) {
                    var st = document.createElement('style');
                    st.id = 'pt3-styles';
                    st.type = 'text/css';
                    st.appendChild(document.createTextNode(resp.responseText || ''));
                    document.head.appendChild(st);
                }
            });
        } catch (e) { /* ignore */ }
    },

    mountPage: function () {
        var me = this;
        if (me.overlayEl) return true;

        var top = me.headerHeight();
        var div = document.createElement('div');
        div.id = 'pt3-page-host';
        div.style.cssText = 'position:fixed;left:0;right:0;bottom:0;top:' + top +
            'px;z-index:12000;background:#ffffff;overflow:hidden;display:block;';
        document.body.appendChild(div);

        me.overlayEl = Ext.get(div);
        me.page.render(me.overlayEl);

        var applySize = function () {
            if (!me.overlayEl || !me.page) return;
            var w = div.offsetWidth || window.innerWidth;
            var h = div.offsetHeight || (window.innerHeight - top);
            me.page.setSize(w, h);
        };

        applySize();
        setTimeout(applySize, 250);
        setTimeout(applySize, 900);

        window.addEventListener('resize', applySize);
        me.injectStyles();
        me.mounted = 'page';
        return true;
    },

    // ------------------------------------------------------------------
    // Проверка источника: отчёт PILOT №172 по первому объекту
    // ------------------------------------------------------------------
    loadVehicles: function (cb) {
        var me = this;
        if (me.vehicles && me.vehicles.length) { cb(me.vehicles, me.vehRaw); return; }
        Ext.Ajax.request({
            url: '/ax/veh/list.php',
            timeout: 30000,
            success: function (resp) {
                var raw = resp.responseText || '';
                var data = null;
                try { data = Ext.decode(raw); } catch (e) { data = null; }
                me.vehRaw = raw;
                me.vehicles = me.collectVehicles(data);
                cb(me.vehicles, raw);
            },
            failure: function (resp) { cb([], (resp && resp.responseText) || 'нет ответа'); }
        });
    },

    collectVehicles: function (data) {
        var out = [];
        if (!Ext.isArray(data)) return out;
        Ext.each(data, function (item) {
            if (!item || typeof item !== 'object') return;
            var id = parseInt(item.id, 10);
            if (!id || id < 0) return;              // отрицательные — заголовки групп
            var name = String(item.name || '').replace(/<[^>]*>/g, '').trim();
            out.push({ id: id, name: name || String(id) });
        });
        return out;
    },

    testSource: function () {
        var me = this;
        var date = me.dateIso();
        var p = String(date).split('-');
        var ddmm = p[2] + '.' + p[1] + '.' + p[0];
        var startTs = Math.floor(new Date(p[0], parseInt(p[1], 10) - 1, parseInt(p[2], 10), 0, 0, 0).getTime() / 1000);
        var endTs = startTs + 86399;
        var log = [];
        var veh = null;

        function finish(title) {
            me.showTestResult(title || l('результаты проверки'), log.join('\n\n'));
        }

        function stepReports() {
            Ext.Ajax.request({
                url: '/ax/get_reports_list.php',
                timeout: 30000,
                success: function (resp) {
                    var list = null;
                    try { list = Ext.decode(resp.responseText); } catch (e) { list = null; }
                    if (!Ext.isArray(list)) { log.push('==== список отчётов\nне удалось получить'); finish(); return; }

                    var words = ['trip', 'stop', 'point', 'park', 'route', 'track', 'visit', 'sensor', 'движен', 'стоян', 'останов', 'рейс'];
                    var cand = [];
                    Ext.each(list, function (r) {
                        var n = String(r.name || '').toLowerCase();
                        for (var i = 0; i < words.length; i++) {
                            if (n.indexOf(words[i]) >= 0) { cand.push(r); break; }
                        }
                    });
                    log.push('==== подходящие отчёты (' + cand.length + ' из ' + list.length + ')\n' +
                        cand.slice(0, 20).map(function (r) { return r.id + ' · ' + r.name; }).join('\n'));

                    var tests = cand.slice(0, 4);
                    var i = 0;

                    function nextReport() {
                        if (i >= tests.length) { stepBigData(); return; }
                        var r = tests[i++];
                        Ext.Ajax.request({
                            url: '/ax/reports.php',
                            method: 'POST',
                            timeout: 120000,
                            params: {
                                cont_time: 120, type: 1, group: 1,
                                start_date: ddmm, stop_date: ddmm,
                                start_time: '00:00', stop_time: '23:59',
                                veh_id: veh.id, lang: 'ru', report_type: r.id,
                                explode: 1, drivers_id: ''
                            },
                            success: function (resp) {
                                var t = resp.responseText || '';
                                var rows = 0, d = null;
                                try { d = Ext.decode(t); } catch (e) { d = null; }
                                if (d && Ext.isArray(d.data)) rows = d.data.length;
                                log.push('==== отчёт ' + r.id + ' «' + r.name + '» · HTTP ' + resp.status +
                                    ' · ' + t.length + ' симв. · строк: ' + rows +
                                    '\n' + t.substring(0, 700));
                                nextReport();
                            },
                            failure: function (resp) {
                                log.push('==== отчёт ' + r.id + ' · HTTP ' + (resp && resp.status ? resp.status : '?'));
                                nextReport();
                            }
                        });
                    }
                    nextReport();
                },
                failure: function () { log.push('==== список отчётов\nHTTP ошибка'); finish(); }
            });
        }

        function stepBigData() {
            Ext.Ajax.request({
                url: '/ax/sensors/bigdata.php',
                params: { veh_id: veh.id, from: startTs, to: endTs, sensor: 'BLE' },
                timeout: 60000,
                success: function (resp) {
                    var t = resp.responseText || '';
                    log.push('==== sensors/bigdata · HTTP ' + resp.status + ' · ' + t.length + ' симв.\n' +
                        t.substring(0, 900));
                    finish();
                },
                failure: function (resp) {
                    var t = '';
                    try { t = resp && resp.responseText ? resp.responseText : ''; } catch (e) { t = ''; }
                    log.push('==== sensors/bigdata · HTTP ' + (resp && resp.status ? resp.status : '?') +
                        '\n' + t.substring(0, 500));
                    finish();
                }
            });
        }

        me.showTestResult(l('проверяю…'), 'ищу рабочий источник посещений…');

        me.loadVehicles(function (vehs, raw) {
            if (!vehs.length) { me.showTestResult(l('объекты не найдены'), String(raw || '').substring(0, 3000)); return; }
            veh = vehs[0];
            log.push('объектов: ' + vehs.length + ', тест на ' + veh.name + ' (id ' + veh.id + '), дата ' + date);
            stepReports();
        });
    },

    showTestResult: function (title, body) {
        var me = this;
        if (me._testWin) me._testWin.close();
        me._testWin = Ext.create('Ext.window.Window', {
            title: l('Проверка источника') + ' — ' + title,
            width: 920, height: 560, modal: false, layout: 'fit',
            items: [{
                xtype: 'component', autoScroll: true, style: 'background:#0f172a;color:#e2e8f0;padding:10px',
                html: '<pre style=white-space:pre-wrap;word-break:break-all;font-size:11px;margin:0>' +
                      Ext.String.htmlEncode(body) + '</pre>'
            }],
            buttons: [{ text: l('Закрыть'), handler: function () { me._testWin.close(); } }]
        }).show();
    },

    ensurePage: function () {
        var me = this;
        if (me.page) return;

        me.winDate = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 45, width: 170, format: 'Y-m-d',
            value: me.dateField.getValue() || new Date(),
            listeners: { change: function () { if (me.pageVisible()) me.loadReport(); } }
        });

        me.reportTitle = Ext.create('Ext.Component', { cls: 'pt3-report-head', html: '' });
        me.reportInfo = Ext.create('Ext.Component', { cls: 'pt3-report-info', html: '' });

        me.routesStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'terminals', 'buses', 'trips', 'plan', 'diff', 'pct'], data: []
        });
        me.summaryStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'terminals', 'buses', 'trips', 'plan', 'diff', 'pct'], data: []
        });
        me.detailStore = Ext.create('Ext.data.Store', {
            fields: ['plate', 'trips', 'a2b', 'b2a', 'period'], data: []
        });
        me.legsStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'plate', 'from', 'to', 'dep', 'arr', 'minutes'], data: []
        });

        me.routesGrid = Ext.create('Ext.grid.Panel', {
            store: me.routesStore, border: false, cls: 'pt3-routes-grid', title: l('Маршруты клиента'),
            columns: [
                { text: l('№'), dataIndex: 'route', width: 55 },
                { text: l('Конечные'), dataIndex: 'terminals', flex: 1,
                  renderer: function (v) { return Ext.String.htmlEncode(v); } },
                { text: l('План'), dataIndex: 'plan', width: 55, align: 'center' },
                { text: l('Факт'), dataIndex: 'trips', width: 55, align: 'center' }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length) me.selectRoute(recs[0].get('route'));
                }
            }
        });

        me.summaryGrid = Ext.create('Ext.grid.Panel', {
            store: me.summaryStore, border: false, cls: 'pt3-summary-grid', title: l('Свод'),
            columns: [
                { text: l('Маршрут'), dataIndex: 'route', width: 80 },
                { text: l('Конечные'), dataIndex: 'terminals', flex: 1,
                  renderer: function (v) { return Ext.String.htmlEncode(v); } },
                { text: l('Бортов'), dataIndex: 'buses', width: 75, align: 'center' },
                { text: l('Рейсов'), dataIndex: 'trips', width: 75, align: 'center' },
                { text: l('План'), dataIndex: 'plan', width: 70, align: 'center' },
                { text: l('Отклонение'), dataIndex: 'diff', width: 100, align: 'center',
                  renderer: function (v) {
                      if (v === 0) return '0';
                      return '<span style="color:' + (v > 0 ? '#15803D' : '#B91C1C') + ';font-weight:700">' +
                          (v > 0 ? '+' : '') + v + '</span>';
                  } },
                { text: l('Выполнение'), dataIndex: 'pct', width: 100, align: 'center',
                  renderer: function (v) {
                      if (v === null || v === undefined) return '—';
                      return '<span style="color:' + (v >= 100 ? '#15803D' : '#B91C1C') + ';font-weight:700">' +
                          String(v).replace('.', ',') + ' %</span>';
                  } }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length) me.selectRoute(recs[0].get('route'));
                }
            }
        });

        me.detailGrid = Ext.create('Ext.grid.Panel', {
            store: me.detailStore, border: false, cls: 'pt3-detail-grid', title: l('Детали'),
            columns: [
                { text: l('Гос. номер'), dataIndex: 'plate', flex: 1,
                  renderer: function (v) {
                      return '<a href="#" class="pt3-plate-link" onclick="return false;">' +
                          Ext.String.htmlEncode(v) + '</a>';
                  } },
                { text: l('Рейсов'), dataIndex: 'trips', width: 70, align: 'center' },
                { text: l('К1 → К2'), dataIndex: 'a2b', width: 70, align: 'center' },
                { text: l('К2 → К1'), dataIndex: 'b2a', width: 70, align: 'center' },
                { text: l('Период'), dataIndex: 'period', width: 120 }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length) me.selectBus(recs[0].get('plate'));
                },
                cellclick: function (grid, td, cellIndex, rec) {
                    if (cellIndex === 0) me.selectBus(rec.get('plate'));
                }
            }
        });

        me.legsGrid = Ext.create('Ext.grid.Panel', {
            store: me.legsStore, border: false, cls: 'pt3-legs-grid', title: l('Рейсы'),
            columns: [
                { text: l('Маршрут'), dataIndex: 'route', width: 75 },
                { text: l('Гос. номер'), dataIndex: 'plate', width: 105 },
                { text: l('Откуда'), dataIndex: 'from', flex: 1 },
                { text: l('Куда'), dataIndex: 'to', flex: 1 },
                { text: l('Отправление'), dataIndex: 'dep', width: 95, align: 'center' },
                { text: l('Прибытие'), dataIndex: 'arr', width: 85, align: 'center' },
                { text: l('В пути, мин'), dataIndex: 'minutes', width: 90, align: 'center' }
            ]
        });

        me.page = Ext.create('Ext.panel.Panel', {
            layout: 'border', border: false, cls: 'pt3-report-page',
            tbar: [
                me.winDate,
                { text: l('Построить'), iconCls: 'fa fa-rotate', handler: function () { me.loadReport(); } },
                '-',
                { text: l('Вчера'), handler: function () { me.shiftDate(-1); } },
                { text: l('Сегодня'), handler: function () { me.shiftDate(0); } },
                '->',
                {
                    text: l('Проверить источник'), iconCls: 'fa fa-stethoscope',
                    handler: function () { me.testSource(); }
                },
                { text: l('К карте'), iconCls: 'fa fa-map', handler: function () { me.hideReport(); } },
                { xtype: 'tbtext', cls: 'pt-version', text: 'v' + me.version }
            ],
            items: [
                {
                    region: 'west', width: 400, split: true, layout: 'fit', border: false,
                    cls: 'pt3-west', items: [me.routesGrid]
                },
                {
                    region: 'center', layout: 'border', border: false, cls: 'pt3-center',
                    dockedItems: [me.reportTitle, me.reportInfo],
                    items: [
                        { region: 'center', layout: 'fit', border: false, items: [me.summaryGrid] },
                        {
                            region: 'south', height: 320, split: true, layout: 'border', border: false,
                            items: [
                                { region: 'west', width: 450, split: true, layout: 'fit', border: false, items: [me.detailGrid] },
                                { region: 'center', layout: 'fit', border: false, items: [me.legsGrid] }
                            ]
                        }
                    ]
                }
            ]
        });
    },

    // ------------------------------------------------------------------
    // Данные
    // ------------------------------------------------------------------
    dateIso: function () {
        var f = (this.pageVisible() && this.winDate) ? this.winDate : this.dateField;
        return Ext.Date.format((f && f.getValue()) || new Date(), 'Y-m-d');
    },

    shiftDate: function (days) {
        var me = this;
        var d = new Date();
        d.setDate(d.getDate() + days);
        if (me.winDate) me.winDate.setValue(d);
        if (me.dateField) me.dateField.setValue(d);
        if (!me.pageVisible()) me.loadReport();
    },

    loadReport: function () {
        var me = this;
        if (!me.page) return;
        var date = me.dateIso();
        me.reportTitle.update('<div class="pt3-report-title">' +
            Ext.String.htmlEncode(me.clientName || '') + ' · ' + date + '</div>');
        me.summaryStore.loadData([]);
        me.routesStore.loadData([]);
        me.detailStore.loadData([]);
        me.legsStore.loadData([]);
        me.reportInfo.update('<div class="pt3-status-inner">' + l('Загрузка отчёта…') + '</div>');

        var paths = [
            me.BASE + 'data/reports/' + me.accountId + '/' + date + '.json',
            '/store/passenger_transit/data/reports/' + me.accountId + '/' + date + '.json',
            'data/reports/' + me.accountId + '/' + date + '.json'
        ];
        var idx = 0;

        function tryNext(lastError) {
            if (idx >= paths.length) {
                me.reportInfo.update('<div class="pt3-status-inner pt3-warn">' +
                    l('Не удалось загрузить отчёт за') + ' ' + date + '.<br>' +
                    Ext.String.htmlEncode(paths.join(' · ')) +
                    (lastError ? '<br>' + l('Ответ') + ': ' + Ext.String.htmlEncode(lastError) : '') +
                    '</div>');
                return;
            }
            var url = paths[idx++];
            Ext.Ajax.request({
                url: url + (url.indexOf('?') < 0 ? '?t=' : '&t=') + new Date().getTime(),
                timeout: 30000,
                success: function (resp) {
                    var data = null;
                    try { data = Ext.decode(resp.responseText); } catch (e) { data = null; }
                    if (!data || !Ext.isArray(data.routes)) {
                        me.reportInfo.update('<div class="pt3-status-inner pt3-warn">' +
                            l('Отчёт за эту дату не сформирован') + ' (' + date + ').<br>' +
                            Ext.String.htmlEncode(url) + '</div>');
                        return;
                    }
                    me.report = data;
                    me.lastSource = url;
                    me.renderReport();
                },
                failure: function (resp) {
                    tryNext('HTTP ' + (resp && resp.status ? resp.status : '?') + ' · ' + url);
                }
            });
        }
        tryNext();
    },

    renderReport: function () {
        var me = this;
        var rep = me.report;
        if (!rep) return;

        me.reportTitle.update('<div class="pt3-report-title">' +
            Ext.String.htmlEncode(rep.client || me.clientName) + ' · ' + rep.date + '</div>');

        var rows = [];
        var tB = 0, tT = 0, tP = 0;
        Ext.each(rep.routes || [], function (r) {
            var plan = r.plan || 0;
            var pct = plan ? Math.round(r.trips * 1000 / plan) / 10 : null;
            rows.push({
                route: r.route, terminals: r.t1 + ' — ' + r.t2,
                buses: r.buses, trips: r.trips, plan: plan,
                diff: r.trips - plan, pct: pct
            });
            tB += r.buses; tT += r.trips; tP += plan;
        });

        me.routesStore.loadData(rows);
        me.summaryStore.loadData(rows);

        me.summaryGrid.setTitle(l('Свод') + ' · ' + l('бортов') + ' ' + tB +
            ' · ' + l('рейсов') + ' ' + tT + ' · ' + l('план') + ' ' + tP +
            (tP ? ' · ' + l('выполнение') + ' ' + (Math.round(tT * 1000 / tP) / 10) + ' %' : ''));

        me.reportInfo.update('<div class="pt3-status-inner">' +
            l('Объектов') + ': ' + (rep.vehicles_total || 0) +
            ' · ' + l('со считыванием') + ': ' + (rep.vehicles_with_reads || 0) +
            ' · ' + l('без считывателя') + ': ' + (rep.vehicles_no_reader || 0) +
            '</div>');

        if (rows.length) {
            me.summaryGrid.getSelectionModel().select(0);
            me.selectRoute(rows[0].route);
        }
    },

    selectRoute: function (routeName) {
        var me = this;
        if (!me.report) return;
        var route = null;
        Ext.each(me.report.routes, function (r) { if (r.route === routeName) { route = r; return false; } });
        if (!route) return;

        me.selectedRoute = routeName;
        me.detailGrid.setTitle(l('Автобусы') + ' · ' + routeName);
        me.legsGrid.setTitle(l('Рейсы') + ' · ' + l('выберите борт'));
        me.legsStore.loadData([]);

        var rows = [];
        Ext.each(route.details || [], function (b) {
            rows.push({ plate: b.plate, trips: b.trips, a2b: b.a2b, b2a: b.b2a, period: b.period });
        });
        me.detailStore.loadData(rows);
        if (rows.length) {
            me.detailGrid.getSelectionModel().select(0);
            me.selectBus(rows[0].plate);
        }
    },

    selectBus: function (plate) {
        var me = this;
        if (!me.report) return;
        var route = null;
        Ext.each(me.report.routes, function (r) { if (r.route === me.selectedRoute) { route = r; return false; } });
        if (!route) return;
        var bus = null;
        Ext.each(route.details || [], function (b) { if (b.plate === plate) { bus = b; return false; } });

        me.legsGrid.setTitle(l('Рейсы') + ' · ' + plate + ' · ' + route.route);
        if (!bus || !bus.legs) { me.legsStore.loadData([]); return; }

        var rows = [];
        Ext.each(bus.legs, function (leg) {
            rows.push({
                route: route.route, plate: plate,
                from: leg[0] === 'A' ? route.t1 : route.t2,
                to: leg[0] === 'A' ? route.t2 : route.t1,
                dep: leg[1], arr: leg[2],
                minutes: me.minutesBetween(leg[1], leg[2])
            });
        });
        me.legsStore.loadData(rows);
    },

    minutesBetween: function (a, b) {
        function toMin(s) {
            var p = String(s || '').split(':');
            return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
        }
        var d = toMin(b) - toMin(a);
        if (d < 0) d += 1440;
        return d;
    }
});
