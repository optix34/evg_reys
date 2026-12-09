// ============================================================================
// PILOT · Аналитика: BLE-отчёт по маршрутам клиента
// ============================================================================

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    version: '3.1.2',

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
        me.mounted = null;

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
                    if (me.mounted) me.loadReport();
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
        if (me.mounted) me.loadReport();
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
    // Размещение страницы отчёта
    // ------------------------------------------------------------------
    openReport: function () {
        var me = this;
        me.ensureReport();
        if (me.mounted) me.showReport();
        else if (!me.mountReport()) {
            me.statusText.update('<div class="pt3-status-inner pt3-warn">' +
                l('Не удалось разместить страницу отчёта — обновите страницу PILOT.') + '</div>');
            return;
        }
        if (!me.accountId) { me.pendingOpen = true; me.detectClient(); return; }
        me.loadReport();
    },

    ensureReport: function () {
        var me = this;
        if (me.page) return;

        me.winDate = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 45, width: 170, format: 'Y-m-d',
            value: me.dateField.getValue() || new Date(),
            listeners: {
                change: function () { if (me.mounted) me.loadReport(); }
            }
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
            store: me.routesStore, border: false, cls: 'pt3-routes-grid',
            title: l('Маршруты клиента'),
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
            store: me.summaryStore, border: false, cls: 'pt3-summary-grid',
            title: l('Свод'),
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
            title: l('BLE-отчёт по маршрутам'),
            layout: 'border', border: false, cls: 'pt3-report-panel',
            tbar: [
                me.winDate,
                { text: l('Построить'), iconCls: 'fa fa-rotate', handler: function () { me.loadReport(); } },
                '-',
                { text: l('Вчера'), handler: function () { me.shiftDate(-1); } },
                { text: l('Сегодня'), handler: function () { me.shiftDate(0); } },
                '->',
                { text: l('Свернуть'), iconCls: 'fa fa-compress', handler: function () { me.hideReport(); } },
                { xtype: 'tbtext', cls: 'pt-version', text: 'v' + me.version }
            ],
            items: [
                {
                    region: 'west', width: 420, split: true, layout: 'fit', border: false,
                    cls: 'pt3-west', items: [me.routesGrid]
                },
                {
                    region: 'center', layout: 'border', border: false, cls: 'pt3-center',
                    dockedItems: [me.reportTitle, me.reportInfo],
                    items: [
                        { region: 'center', layout: 'fit', border: false, items: [me.summaryGrid] },
                        {
                            region: 'south', height: 330, split: true, layout: 'border', border: false,
                            items: [
                                { region: 'west', width: 470, split: true, layout: 'fit', border: false, items: [me.detailGrid] },
                                { region: 'center', layout: 'fit', border: false, items: [me.legsGrid] }
                            ]
                        }
                    ]
                }
            ]
        });
    },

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

    mountReport: function () {
        var me = this;
        var mf = null;
        try { mf = window.skeleton && (skeleton.mapframe || skeleton.map_frame); } catch (e) { mf = null; }

        // 1) вкладка в области карты
        if (mf && mf.add && mf.setActiveTab) {
            try {
                mf.add(me.page);
                mf.setActiveTab(me.page);
                me.mounted = 'mapframe';
                return true;
            } catch (e1) { /* дальше */ }
        }

        // 2) оверлей поверх карты
        var host = me.getMapHost();
        if (host) {
            try {
                if (host.getStyle('position') === 'static') host.setStyle('position', 'relative');
                me.overlayEl = host.createChild({ cls: 'pt3-overlay' });
                me.page.render(me.overlayEl);
                me.page.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
                me.mounted = 'map';
                return true;
            } catch (e2) { me.overlayEl = null; }
        }

        // 3) фиксированный слой
        try {
            me.overlayEl = Ext.getBody().createChild({ cls: 'pt3-overlay pt3-overlay-fixed' });
            me.page.render(me.overlayEl);
            me.page.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
            me.mounted = 'fixed';
            return true;
        } catch (e3) { /* ignore */ }
        return false;
    },

    showReport: function () {
        var me = this;
        if (me.mounted === 'mapframe' && me.page && me.page.ownerCt && me.page.ownerCt.setActiveTab) {
            me.page.ownerCt.setActiveTab(me.page);
            return;
        }
        if (me.overlayEl) me.overlayEl.show();
    },

    hideReport: function () {
        var me = this;
        if (me.mounted === 'mapframe' && me.page && me.page.ownerCt && me.page.ownerCt.setActiveTab) {
            var tp = me.page.ownerCt;
            var first = tp.items && tp.items.getAt ? tp.items.getAt(0) : null;
            if (first && first !== me.page) tp.setActiveTab(first);
            return;
        }
        if (me.overlayEl) me.overlayEl.hide();
    },

    // ------------------------------------------------------------------
    // Данные
    // ------------------------------------------------------------------
    dateIso: function () {
        var f = (this.mounted && this.winDate) ? this.winDate : this.dateField;
        return Ext.Date.format((f && f.getValue()) || new Date(), 'Y-m-d');
    },

    shiftDate: function (days) {
        var me = this;
        var d = new Date();
        d.setDate(d.getDate() + days);
        if (me.winDate) me.winDate.setValue(d);
        if (me.dateField) me.dateField.setValue(d);
        if (!me.mounted) me.loadReport();
    },

    loadReport: function () {
        var me = this;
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
