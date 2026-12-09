// ============================================================================
// PILOT · BLE-отчёты по клиентам
// Модуль показывает отчёт только по маршрутам текущего клиента (по orgid кабинета).
// ============================================================================

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    version: '3.1.0',

    BASE: 'https://optix34.github.io/evg_reys/',

    // известные клиенты: подпись в шапке
    CLIENTS: {
        '1065': { name: 'ЗЕНИТ-АВТОТРАНС' },
        '1163': { name: 'СЕВТРАНСТРЕСТ' }
    },

    initModule: function () {
        var me = this;

        me.accountId = null;
        me.clientName = '';
        me.report = null;
        me.win = null;

        me.dateField = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 45, flex: 1,
            format: 'Y-m-d',
            value: new Date(new Date().getTime() - 86400000)
        });

        me.statusText = Ext.create('Ext.Component', {
            cls: 'pt3-status',
            html: '<div class="pt3-status-inner">' + l('Определяем клиента…') + '</div>'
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
                }
            }
        });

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
                            l('Отчёт строится по меткам на конечных. Показываются только маршруты вашего договора. ' +
                              'Период по умолчанию — один день (вчера).') +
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
                else if (me.overlayEl) me.overlayEl.hide();
            });
        }

        me.detectClient();
        setTimeout(function () {
            if (skeleton.navigation.getActiveTab && skeleton.navigation.getActiveTab() === me.navTab) {
                me.openReport();
            }
        }, 300);
    },

    // Текущий договор из конфигурации кабинета
    readGlobalAccount: function () {
        try {
            var gc = window.global_conf || null;
            if (!gc) return null;
            var conf = gc.conf || gc;
            var id = conf.account_id || conf.accountId;
            if (!id && conf.account && typeof conf.account === 'object') id = conf.account.id || conf.account.account_id;
            if (!id && conf.acc && typeof conf.acc === 'object') id = conf.acc.id || conf.acc.account_id;
            if (id) return String(id);
        } catch (e) { /* ignore */ }
        return null;
    },

    // ------------------------------------------------------------------
    // Клиент: orgid корневой папки дерева объектов
    // ------------------------------------------------------------------
    detectClient: function (force) {
        var me = this;
        if (me.accountId && !force) { me.updateStatus(); return; }
        me.statusText.update('<div class="pt3-status-inner">' + l('Определяем клиента…') + '</div>');

        // 1) договор из конфигурации кабинета — самый надёжный источник
        var accId = me.readGlobalAccount();
        if (accId) {
            me.detectedIds = [accId];
            me.applyClient(accId);
            return;
        }

        // 2) по дереву объектов
        Ext.Ajax.request({
            url: '/ax/tree.php',
            params: { vehs: 1, lat: 1, lon: 1, state: 1 },
            timeout: 30000,
            success: function (resp) {
                var data = null;
                try { data = Ext.decode(resp.responseText); } catch (e) { data = null; }
                var id = me.findOrgId(data);
                if (!id) { me.setUnknownClient(l('не удалось определить договор')); return; }
                me.applyClient(id);
            },
            failure: function () { me.setUnknownClient(l('дерево объектов недоступно')); }
        });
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

    findOrgId: function (data) {
        var me = this;
        var ids = me.collectOrgIds(data);
        me.detectedIds = ids;
        // приоритет — известный договор, иначе корневой orgid
        for (var i = 0; i < ids.length; i++) {
            if (me.CLIENTS[ids[i]]) return ids[i];
        }
        return ids.length ? ids[0] : null;
    },

    applyClient: function (id) {
        var me = this;
        me.accountId = String(id);
        me.clientName = (me.CLIENTS[me.accountId] || {}).name || (l('Договор') + ' ' + id);
        me.updateStatus();
        if (me.pendingOpen) {
            me.pendingOpen = false;
            me.loadReport();
        }
    },

    setUnknownClient: function (why) {
        var me = this;
        me.accountId = null;
        me.statusText.update('<div class="pt3-status-inner pt3-warn">' +
            Ext.String.htmlEncode(why) + '. ' + l('Нажмите «Определить клиента заново».') + '</div>');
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
    // Отчёт
    // ------------------------------------------------------------------
    openReport: function () {
        var me = this;
        me.ensureWindow();
        if (me.overlayEl) me.overlayEl.show();
        else if (!me.mountOverlay()) {
            me.statusText.update('<div class="pt3-status-inner pt3-warn">' +
                l('Не найден контейнер карты — откройте любую вкладку с картой и повторите.') + '</div>');
            return;
        }
        if (me.winDate && me.dateField) me.winDate.setValue(me.dateField.getValue());
        if (!me.accountId) {
            me.pendingOpen = true;
            me.reportTitle.update('<div class="pt3-report-title">' + l('Определяем клиента…') + '</div>');
            me.detectClient();
            return;
        }
        me.loadReport();
    },

    dateIso: function () {
        var f = (this.win && this.win.isVisible() && this.winDate) ? this.winDate : this.dateField;
        return Ext.Date.format((f && f.getValue()) || new Date(), 'Y-m-d');
    },

    loadReport: function () {
        var me = this;
        var date = me.dateIso();
        me.reportTitle.update('<div class="pt3-report-title">' +
            Ext.String.htmlEncode(me.clientName) + ' · ' + date + '</div>');
        me.summaryStore.loadData([]);
        me.detailStore.loadData([]);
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
                    l('Проверено') + ':<br>' + Ext.String.htmlEncode(paths.join('<br>')) +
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
                            l('Источник') + ': ' + Ext.String.htmlEncode(url) + '</div>');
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
                route: r.route,
                terminals: r.t1 + ' — ' + r.t2,
                buses: r.buses,
                trips: r.trips,
                plan: plan,
                diff: r.trips - plan,
                pct: pct
            });
            tB += r.buses; tT += r.trips; tP += plan;
        });

        me.summaryStore.loadData(rows);
        if (me.routesStore) me.routesStore.loadData(rows);
        me.summaryGrid.setTitle(l('Свод') + ' · ' + l('бортов') + ' ' + tB +
            ', ' + l('рейсов') + ' ' + tT + ', ' + l('план') + ' ' + tP +
            (tP ? ', ' + l('выполнение') + ' ' + (Math.round(tT * 1000 / tP) / 10) + ' %' : ''));

        me.reportInfo.update('<div class="pt3-status-inner">' +
            l('Объектов в договоре') + ': ' + (rep.vehicles_total || 0) +
            ' · ' + l('со считыванием меток') + ': ' + (rep.vehicles_with_reads || 0) +
            ' · ' + l('ездили без считывателя') + ': ' + (rep.vehicles_no_reader || 0) +
            '</div>');

        if (rows.length) me.selectRoute(rows[0].route);
    },

    selectRoute: function (routeName) {
        var me = this;
        if (!me.report) return;
        var route = null;
        Ext.each(me.report.routes, function (r) { if (r.route === routeName) { route = r; return false; } });
        me.selectedRoute = routeName;
        me.detailGrid.setTitle(l('Автобусы') + ' · ' + routeName);
        me.legsStore.loadData([]);
        me.legsGrid.setTitle(l('Рейсы') + ' · ' + l('выберите борт'));

        var rows = [];
        Ext.each(route.details || [], function (b) {
            rows.push({
                plate: b.plate, trips: b.trips, a2b: b.a2b, b2a: b.b2a, period: b.period
            });
        });
        me.detailStore.loadData(rows);

        if (rows.length) {
            me.detailGrid.getSelectionModel().select(0);
            me.selectBus(rows[0].plate);
        }
    },

    // Рейсы выбранного борта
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
            var side = leg[0];
            var dep = leg[1], arr = leg[2];
            var mins = me.minutesBetween(dep, arr);
            rows.push({
                route: route.route,
                plate: plate,
                from: side === 'A' ? route.t1 : route.t2,
                to: side === 'A' ? route.t2 : route.t1,
                dep: dep,
                arr: arr,
                minutes: mins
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
    },

    ensureWindow: function () {
        var me = this;
        if (me.win) return;

        me.summaryStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'terminals', 'buses', 'trips', 'plan', 'diff', 'pct'], data: []
        });
        me.detailStore = Ext.create('Ext.data.Store', {
            fields: ['plate', 'trips', 'a2b', 'b2a', 'period'], data: []
        });

        me.summaryGrid = Ext.create('Ext.grid.Panel', {
            store: me.summaryStore, border: false, cls: 'pt3-summary-grid',
            title: l('Свод'),
            columns: [
                { text: l('Маршрут'), dataIndex: 'route', width: 80 },
                { text: l('Конечные'), dataIndex: 'terminals', flex: 1 },
                { text: l('Бортов'), dataIndex: 'buses', width: 75, align: 'center' },
                { text: l('Рейсов'), dataIndex: 'trips', width: 75, align: 'center' },
                { text: l('План'), dataIndex: 'plan', width: 70, align: 'center' },
                {
                    text: l('Отклонение'), dataIndex: 'diff', width: 100, align: 'center',
                    renderer: function (v) {
                        if (v === 0) return '0';
                        return '<span style="color:' + (v > 0 ? '#15803D' : '#B91C1C') + ';font-weight:700">' +
                            (v > 0 ? '+' : '') + v + '</span>';
                    }
                },
                {
                    text: l('Выполнение'), dataIndex: 'pct', width: 100, align: 'center',
                    renderer: function (v) {
                        if (v === null || v === undefined) return '—';
                        return '<span style="color:' + (v >= 100 ? '#15803D' : '#B91C1C') + ';font-weight:700">' +
                            String(v).replace('.', ',') + ' %</span>';
                    }
                }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length) me.selectRoute(recs[0].get('route'));
                }
            }
        });

        me.legsStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'plate', 'from', 'to', 'dep', 'arr', 'minutes'], data: []
        });

        me.detailGrid = Ext.create('Ext.grid.Panel', {
            store: me.detailStore, border: false, cls: 'pt3-detail-grid',
            title: l('Детали'),
            columns: [
                {
                    text: l('Гос. номер'), dataIndex: 'plate', flex: 1,
                    renderer: function (v) {
                        return '<a href="#" class="pt3-plate-link" onclick="return false;">' +
                            Ext.String.htmlEncode(v) + '</a>';
                    }
                },
                { text: l('Рейсов'), dataIndex: 'trips', width: 70, align: 'center' },
                { text: l('К1 → К2'), dataIndex: 'a2b', width: 70, align: 'center' },
                { text: l('К2 → К1'), dataIndex: 'b2a', width: 70, align: 'center' },
                { text: l('Период'), dataIndex: 'period', width: 120 }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length) me.selectBus(recs[0].get('plate'));
                },
                cellclick: function (grid, td, cellIndex, rec, tr, rowIndex) {
                    if (cellIndex === 0) me.selectBus(rec.get('plate'));
                }
            }
        });

        me.legsGrid = Ext.create('Ext.grid.Panel', {
            store: me.legsStore, border: false, cls: 'pt3-legs-grid',
            title: l('Рейсы'),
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

        me.winDate = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 45, width: 170, format: 'Y-m-d',
            value: me.dateField.getValue() || new Date(),
            listeners: { change: function () { if (me.win && me.win.isVisible()) me.loadReport(); } }
        });

        me.reportTitle = Ext.create('Ext.Component', { cls: 'pt3-report-head', html: '' });
        me.reportInfo = Ext.create('Ext.Component', { cls: 'pt3-report-info', html: '' });

        me.win = Ext.create('Ext.panel.Panel', {
            title: l('BLE-отчёт по маршрутам'),
            header: { cls: 'pt3-page-header' },
            layout: 'border', border: false, cls: 'pt3-report-panel',
            tbar: [
                me.winDate,
                { text: l('Построить'), iconCls: 'fa fa-rotate', handler: function () { me.loadReport(); } },
                '-',
                { text: l('Вчера'), handler: function () { me.shiftDate(-1); } },
                { text: l('Сегодня'), handler: function () { me.shiftDate(0); } },
                '->',
                { xtype: 'tbtext', cls: 'pt-version', text: 'v' + me.version }
            ],
            items: [
                {
                    region: 'west', width: 420, split: true, layout: 'fit', border: false,
                    cls: 'pt3-west',
                    dockedItems: [me.buildRoutesBar()],
                    items: [me.buildRoutesGrid()]
                },
                {
                    region: 'center', layout: 'border', border: false, cls: 'pt3-center',
                    dockedItems: [me.reportTitle, me.reportInfo],
                    items: [
                        { region: 'center', layout: 'fit', border: false, items: [me.summaryGrid] },
                        {
                            region: 'south', height: 330, split: true, layout: 'border', border: false,
                            items: [
                                {
                                    region: 'west', width: 470, split: true, layout: 'fit',
                                    border: false, items: [me.detailGrid]
                                },
                                { region: 'center', layout: 'fit', border: false, items: [me.legsGrid] }
                            ]
                        }
                    ]
                }
            ]
        });
        me.mountOverlay();
    },

    // элемент карты, поверх которого показываем отчёт
    getMapHost: function () {
        var c = window.mapContainer;
        if (!c) return null;
        try {
            if (c.getEl) { var el = c.getEl(); if (el) return el; }
            if (c.map && c.map.getContainer) return Ext.get(c.map.getContainer());
            if (c.getContainer) return Ext.get(c.getContainer());
            if (c.dom) return Ext.get(c.dom);
        } catch (e) { /* ignore */ }
        return null;
    },

    mountOverlay: function () {
        var me = this;
        if (me.overlayEl) return true;
        var host = me.getMapHost();
        if (!host) return false;
        try {
            if (host.getStyle('position') === 'static') host.setStyle('position', 'relative');
        } catch (e) { /* ignore */ }
        me.overlayEl = host.createChild({ cls: 'pt3-overlay' });
        me.win.render(me.overlayEl);
        try {
            me.win.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
            host.on('resize', function () {
                if (me.overlayEl) me.win.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
            });
        } catch (e) { /* ignore */ }
        return true;
    },

    shiftDate: function (days) {
        var me = this;
        var base = new Date();
        base.setDate(base.getDate() + days);
        if (me.winDate) me.winDate.setValue(base);
        if (me.dateField) me.dateField.setValue(base);
        me.loadReport();
    },

    buildRoutesBar: function () {
        var me = this;
        return {
            xtype: 'toolbar', dock: 'top', cls: 'pt3-toolbar',
            items: [
                { xtype: 'tbtext', text: l('Маршруты клиента') },
                '->',
                { xtype: 'tbtext', cls: 'pt-version', text: '' }
            ]
        };
    },

    buildRoutesGrid: function () {
        var me = this;
        me.routesStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'terminals', 'buses', 'trips', 'plan', 'diff', 'pct'], data: []
        });
        me.routesGrid = Ext.create('Ext.grid.Panel', {
            store: me.routesStore, border: false, cls: 'pt3-routes-grid',
            columns: [
                { text: l('№'), dataIndex: 'route', width: 60 },
                {
                    text: l('Конечные'), dataIndex: 'terminals', flex: 1,
                    renderer: function (v) { return Ext.String.htmlEncode(v); }
                },
                { text: l('План'), dataIndex: 'plan', width: 60, align: 'center' },
                { text: l('Факт'), dataIndex: 'trips', width: 60, align: 'center' }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length) me.selectRoute(recs[0].get('route'));
                }
            }
        });
        return me.routesGrid;
    }
});
