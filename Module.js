// ============================================================================
// PILOT · Аналитика: BLE-отчёт по маршрутам клиента
// ============================================================================

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    version: '3.2.0',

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
        me.pageVisible = false;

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
                    if (me.page && me.page.isVisible && me.page.isVisible()) me.loadReport();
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
        var ids = (me.detectedIds || []).join(', ');
        me.statusText.update('<div class="pt3-status-inner">' +
            l('Клиент') + ': <b>' + Ext.String.htmlEncode(me.clientName) + '</b>' +
            ' <span class="pt3-badge">ID ' + me.accountId + '</span>' +
            (known ? '' : ' <span class="pt3-warn">' + l('нет данных отчёта') + '</span>') +
            (ids ? '<div class="pt3-ids">' + l('orgid из дерева') + ': ' + Ext.String.htmlEncode(ids) + '</div>' : '') +
            '</div>');
    },

    // ------------------------------------------------------------------
    // Показ окна отчёта
    // ------------------------------------------------------------------
    openReport: function () {
        var me = this;
        me.ensureReport();
        if (!me.page.isVisible()) me.page.show();
        me.page.toFront();
        if (!me.accountId) { me.pendingOpen = true; me.detectClient(); return; }
        me.loadReport();
    },

    showReport: function () {
        if (!this.page) return;
        this.page.show();
        this.page.toFront();
    },

    hideReport: function () {
        if (this.page) this.page.hide();
    },

    // ------------------------------------------------------------------
    // Данные
    // ------------------------------------------------------------------
    dateIso: function () {
        var winOpen = this.page && this.page.isVisible && this.page.isVisible();
        var f = (winOpen && this.winDate) ? this.winDate : this.dateField;
        return Ext.Date.format((f && f.getValue()) || new Date(), 'Y-m-d');
    },

    shiftDate: function (days) {
        var me = this;
        var d = new Date();
        d.setDate(d.getDate() + days);
        if (me.winDate) me.winDate.setValue(d);
        if (me.dateField) me.dateField.setValue(d);
        if (!(me.page && me.page.isVisible && me.page.isVisible())) me.loadReport();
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
