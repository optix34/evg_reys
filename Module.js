// ============================================================================
// PILOT · Аналитика: страница отчёта BLE вместо карты
// ============================================================================

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    version: '3.5.0',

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
        me.mountMode = null;
        me.page = null;

        me.dateField = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 45, width: 170, format: 'Y-m-d',
            value: new Date(new Date().getTime() - 86400000),
            listeners: { change: function () { if (me.page) me.loadReport(); } }
        });

        me.clientCombo = Ext.create('Ext.form.field.ComboBox', {
            fieldLabel: l('Клиент'), labelWidth: 55, width: 260, editable: false,
            emptyText: l('авто'),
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
                    if (me.page) me.loadReport();
                }
            }
        });

        me.statusText = Ext.create('Ext.Component', { cls: 'pt3-status', html: '' });

        if (!window.skeleton) {
            Ext.log('passenger_transit: skeleton not found');
            return;
        }

        // кнопка в шапке PILOT — единственная точка входа
        if (skeleton.header && skeleton.header.insert) {
            skeleton.header.insert(6, {
                xtype: 'button',
                cls: 'header_tool passenger_transit-header-btn',
                iconCls: 'fa fa-clipboard-list',
                tooltip: l('Аналитика: отчёт по маршрутам'),
                handler: function () {
                    if (me.page && me.page.isVisible && me.page.isVisible()) me.showMap();
                    else me.openReport();
                },
                scope: me
            });
        }

        me.detectClient();
        me.openReport();
        me.retryMount();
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
        if (me.page && me.page.isVisible && me.page.isVisible()) me.loadReport();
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
        me.statusText.update('<div class="pt3-status-inner">' +
            l('Клиент') + ': <b>' + Ext.String.htmlEncode(me.clientName) + '</b>' +
            ' <span class="pt3-badge">ID ' + me.accountId + '</span>' +
            (known ? '' : ' <span class="pt3-warn">' + l('нет данных отчёта') + '</span>') +
            '</div>');
    },

    // ------------------------------------------------------------------
    // Страница отчёта
    // ------------------------------------------------------------------
    openReport: function () {
        var me = this;
        me.ensurePage();
        if (!me.mountPage()) {
            Ext.log('passenger_transit: не удалось разместить страницу отчёта');
            me.retryMount();
            return;
        }
        me.activatePage();
        if (me.accountId) me.loadReport();
    },

    activatePage: function () {
        var me = this;
        if (me.mountMode === 'mapframe') {
            try { me.mf.setActiveTab(me.page); } catch (e) { /* ignore */ }
        } else if (me.overlayEl) {
            me.overlayEl.show();
        }
    },

    retryMount: function () {
        var me = this;
        var tries = 0;
        if (me._mountTimer) clearInterval(me._mountTimer);
        me._mountTimer = setInterval(function () {
            tries++;
            if (me.mountMode || tries > 60) { clearInterval(me._mountTimer); return; }
            if (me.mountPage()) me.activatePage();
        }, 2000);
    },

    mountPage: function () {
        var me = this;
        if (me.mountMode) return true;
        if (!me.page) return false;

        // 1) полноэкранная страница поверх карты и бокового меню (под шапкой PILOT)
        try {
            var headerH = 0;
            try {
                if (window.skeleton && skeleton.header && skeleton.header.getEl) {
                    headerH = skeleton.header.getEl().getHeight() || 0;
                }
            } catch (e0) { headerH = 0; }

            me.overlayEl = Ext.getBody().createChild({ cls: 'pt3-overlay pt3-overlay-fixed' });
            me.overlayEl.setStyle('top', headerH + 'px');
            me.page.render(me.overlayEl);
            me.page.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
            me.mountMode = 'fixed';
            me.headerHeight = headerH;

            Ext.EventManager.onWindowResize(function () {
                if (!me.overlayEl || !me.page) return;
                me.page.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
            });
            return true;
        } catch (e1) {
            me.overlayEl = null;
        }

        // 2) вкладка в области карты
        var mf = null;
        try { mf = window.skeleton && (skeleton.mapframe || skeleton.map_frame); } catch (e2) { mf = null; }
        if (mf && mf.add && mf.setActiveTab) {
            try {
                mf.add(me.page);
                mf.setActiveTab(me.page);
                me.mf = mf;
                me.mountMode = 'mapframe';
                return true;
            } catch (e3) { /* дальше */ }
        }

        // 3) оверлей на месте карты
        var host = me.getMapHost();
        if (host) {
            try {
                if (host.getStyle('position') === 'static') host.setStyle('position', 'relative');
                me.overlayEl = host.createChild({ cls: 'pt3-overlay' });
                me.page.render(me.overlayEl);
                me.page.setSize(me.overlayEl.getWidth(), me.overlayEl.getHeight());
                me.mountMode = 'map';
                return true;
            } catch (e4) { me.overlayEl = null; }
        }

        return false;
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

    ensurePage: function () {
        var me = this;
        if (me.page) return;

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
            title: l('BLE-отчёт по маршрутам'),
            layout: 'border', border: false, cls: 'pt3-report-page',
            tbar: [
                me.dateField,
                { text: l('Построить'), iconCls: 'fa fa-rotate', handler: function () { me.loadReport(); } },
                '-',
                { text: l('Вчера'), handler: function () { me.shiftDate(-1); } },
                { text: l('Сегодня'), handler: function () { me.shiftDate(0); } },
                '-',
                me.clientCombo,
                '-',
                me.statusText,
                '->',
                { text: l('Назад к карте'), iconCls: 'fa fa-map', handler: function () { me.showMap(); } },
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

    showMap: function () {
        var me = this;
        if (me.overlayEl) me.overlayEl.hide();
        if (me.mountMode === 'mapframe' && me.mf && me.mf.items && me.mf.items.getAt) {
            var first = me.mf.items.getAt(0);
            if (first && first !== me.page) me.mf.setActiveTab(first);
        }
    },

    // ------------------------------------------------------------------
    // Данные
    // ------------------------------------------------------------------
    dateIso: function () {
        return Ext.Date.format((this.dateField && this.dateField.getValue()) || new Date(), 'Y-m-d');
    },

    shiftDate: function (days) {
        var me = this;
        var d = new Date();
        d.setDate(d.getDate() + days);
        if (me.dateField) me.dateField.setValue(d);
        me.loadReport();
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
