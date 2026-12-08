// passenger_transit/Module.js
// PILOT Extension: Пассажирские перевозки (диспетчеризация)
// Модель: остановочные пункты -> маршрут (параметры, остановки, трасса, режимы, ТС) -> план/факт рейсов
// Данные хранятся локально (localStorage), объекты ТС берутся из PILOT.

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    extensionName: 'passenger_transit',
    version: '2.4.0',

    // Внешний бэкенд оставлен для совместимости, но все запросы обслуживаются локально
    backendBaseUrl: 'https://saggy-return-aide.ngrok-free.dev',

    dbKey: 'passenger_transit_db_v2',

    state: {
        panel: 'routes',          // routes | editor | stops | plan
        routes: [],
        stops: [],
        selectedRouteId: null,
        editingRouteId: null,
        currentTab: 'params',     // params | stops | trace | modes | vehicles | execution
        pilotVehicles: [],
        vehiclesSource: '',
        vehiclesDebug: [],
        drawMode: null,           // 'forward' | 'backward' | 'stop' | null
        drawPoints: [],
        showRouteStops: false,
        mapLayers: {
            routes: {},
            routeStops: [],
            catalogStops: [],
            vehicles: {},
            draft: null,
            draftMarkers: []
        }
    },

    // =====================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =====================================================================

    initModule: function () {
        var me = this;

        me.leftContent = Ext.create('Ext.panel.Panel', {
            layout: 'card', border: false, cls: 'pt-left-content'
        });

        me.navContainer = Ext.create('Ext.panel.Panel', {
            layout: 'fit', border: false,
            dockedItems: [me.buildSectionSwitcher()],
            items: [me.leftContent]
        });

        me.navTab = Ext.create('Pilot.utils.LeftBarPanel', {
            title: l('Диспетчер'),
            iconCls: 'fa fa-bus',
            iconAlign: 'top',
            minimized: false,
            width: 640,
            layout: 'fit',
            items: [me.navContainer]
        });
        me.navTab.map_frame = null;

        if (!window.skeleton || !skeleton.navigation || !skeleton.mapframe) {
            Ext.log('passenger_transit: skeleton not found');
            return;
        }

        skeleton.navigation.add(me.navTab);

        if (skeleton.header && skeleton.header.insert) {
            skeleton.header.insert(6, {
                xtype: 'button',
                cls: 'header_tool passenger_transit-header-btn',
                iconCls: 'fa fa-bus',
                tooltip: l('Диспетчер перевозок'),
                handler: function () { skeleton.navigation.setActiveTab(me.navTab); },
                scope: me
            });
        }

        if (skeleton.navigation.on) {
            skeleton.navigation.on('tabchange', function (tabPanel, newTab) {
                if (newTab === me.navTab) me.onTabActivated();
                else me.onTabDeactivated();
            });
        }

        try {
            me.initDb();
            me.buildPanels();
        } catch (e) {
            Ext.log('passenger_transit: init failed: ' + e.message);
            Ext.Msg.alert(l('Ошибка инициализации'), Ext.String.htmlEncode(e.message || String(e)));
            return;
        }
        me.loadVehiclesFromPilot();

        setTimeout(function () {
            me.createDockPanels();
            if (skeleton.navigation.getActiveTab && skeleton.navigation.getActiveTab() === me.navTab) {
                me.onTabActivated();
            }
        }, 500);
    },

    buildSectionSwitcher: function () {
        var me = this;
        return Ext.create('Ext.toolbar.Toolbar', {
            cls: 'pt-section-switcher',
            items: [
                {
                    text: l('Маршруты'), iconCls: 'fa fa-route', toggleGroup: 'pt-section',
                    pressed: true, handler: function () { me.showPanel('routes'); }
                },
                {
                    text: l('Остановки'), iconCls: 'fa fa-map-marker', toggleGroup: 'pt-section',
                    handler: function () { me.showPanel('stops'); }
                },
                {
                    text: l('План/факт'), iconCls: 'fa fa-chart-column', toggleGroup: 'pt-section',
                    handler: function () { me.showPanel('plan'); }
                },
                {
                    text: l('AI Учёт'), iconCls: 'fa fa-robot', toggleGroup: 'pt-section',
                    handler: function () { me.showPanel('ble'); }
                },
                '->',
                { xtype: 'tbtext', cls: 'pt-version', text: 'v' + (me.version || '') }
            ]
        });
    },

    showPanel: function (name) {
        var me = this;
        me.state.panel = name;
        var cards = { routes: me.routesPanel, editor: me.editorPanel, stops: me.stopsPanel, plan: me.planPanel, ble: me.blePanel };
        var card = cards[name];
        if (card && me.leftContent.getLayout().setActiveItem) {
            me.leftContent.getLayout().setActiveItem(card);
        }
        if (name === 'routes') { me.refreshRoutesGrid(); me.clearEditLayers(); }
        if (name === 'stops') { me.refreshStopsGrid(); me.drawCatalogStops(); }
        if (name === 'plan') { me.refreshPlanPanel(); }
        if (name === 'ble' && me.blePanel) { me.blePanel.refresh(); }
    },

    buildPanels: function () {
        var me = this;
        me.routesPanel = Ext.create('Store.passenger_transit.view.RoutesPanel', { module: me });
        me.editorPanel = Ext.create('Store.passenger_transit.view.RouteEditorPanel', { module: me });
        me.stopsPanel = Ext.create('Store.passenger_transit.view.StopsPanel', { module: me });
        me.planPanel = Ext.create('Store.passenger_transit.view.PlanPanel', { module: me });
        me.blePanel = Ext.create('Store.passenger_transit.view.BlePanel', { module: me });

        me.leftContent.add([me.routesPanel, me.editorPanel, me.stopsPanel, me.planPanel, me.blePanel]);
        me.showPanel('routes');
    },

    onTabActivated: function () {
        var me = this;
        me.state.isTabActive = true;
        me.showDockedPanels();
        me.loadVehiclesFromPilot(function () {
            me.drawVehicleMarkers();
        });
        me.redrawMap();
    },

    onTabDeactivated: function () {
        var me = this;
        me.state.isTabActive = false;
        me.hideDockedPanels();
        me.clearMapLayers();
    },

    // =====================================================================
    // ЛОКАЛЬНАЯ БАЗА
    // =====================================================================

    initDb: function () {
        var me = this;
        var raw = null;
        try { raw = window.localStorage.getItem(me.dbKey); } catch (e) { raw = null; }
        var db = null;
        if (raw) {
            try { db = Ext.decode(raw); } catch (e) { db = null; }
        }
        if (!db || typeof db !== 'object' || db.v !== 2) {
            db = me.migrateV1() || { v: 2, seq: { stop: 0, route: 0, mode: 0 }, stops: [], routes: [], facts: {} };
        }
        db.stops = Ext.isArray(db.stops) ? db.stops : [];
        db.routes = Ext.isArray(db.routes) ? db.routes : [];
        db.facts = db.facts && typeof db.facts === 'object' ? db.facts : {};
        db.bleRoutes = Ext.isArray(db.bleRoutes) ? db.bleRoutes : [];
        db.seq = db.seq || { stop: 0, route: 0, mode: 0 };
        if (db.seq.ble === undefined) db.seq.ble = 0;
        me.db = db;
        me.saveDb();
    },

    // Перенос данных из первой версии хранилища (v1), если новая ещё пуста
    migrateV1: function () {
        var raw = null;
        try { raw = window.localStorage.getItem('passenger_transit_db_v1'); } catch (e) { return null; }
        if (!raw) return null;
        var old = null;
        try { old = Ext.decode(raw); } catch (e) { return null; }
        if (!old || !Ext.isArray(old.routes) || !old.routes.length) return null;

        var db = { v: 2, seq: { stop: 0, route: 0, mode: 0 }, stops: [], routes: [], facts: {} };
        var stopMap = {};
        Ext.each(old.stopsCatalog || [], function (s) {
            db.seq.stop++;
            var ns = {
                id: db.seq.stop, name: s.name || ('Остановка ' + db.seq.stop),
                lat: parseFloat(s.lat) || 0, lon: parseFloat(s.lon) || 0,
                radius: parseInt(s.radius, 10) || 100, minStop: '', maxStop: '',
                transport: s.transport || 'Автобус'
            };
            db.stops.push(ns);
            stopMap[String(s.id)] = ns.id;
        });

        Ext.each(old.routes, function (r) {
            db.seq.route++;
            db.seq.mode++;
            var route = {
                id: db.seq.route,
                number: r.route_number || r.number || '',
                name: r.name || '',
                transport: r.transport || 'Автобус',
                status: r.status === 'active' ? 'active' : 'project',
                lengthForward: parseFloat(r.lengthForward) || 0,
                lengthBackward: parseFloat(r.lengthBackward) || 0,
                stops: [],
                points: {
                    forward: Ext.isArray(r.forward_points) ? r.forward_points : [],
                    backward: Ext.isArray(r.backward_points) ? r.backward_points : []
                },
                modes: [],
                vehicles: []
            };
            Ext.each(r.stops || [], function (rs) {
                var newStopId = stopMap[String(rs.stopId)];
                if (newStopId == null) return;
                route.stops.push({
                    stopId: newStopId,
                    direction: rs.direction || 'forward',
                    control: rs.control ? 1 : 0
                });
            });
            Ext.each(old.vehicles || [], function (v) {
                if (String(v.route_id) !== String(r.id)) return;
                route.vehicles.push({ id: v.vehicle_id, number: v.vehicle_number });
            });
            route.modes.push({
                id: db.seq.mode, days: [1, 2, 3, 4, 5], dateFrom: '', dateTo: '',
                trips: 0, status: 'project'
            });
            db.routes.push(route);
        });

        Ext.log('passenger_transit: migrated ' + db.routes.length + ' routes from v1');
        return db;
    },

    saveDb: function () {
        try { window.localStorage.setItem(this.dbKey, Ext.encode(this.db)); } catch (e) {
            Ext.log('passenger_transit: cannot save db: ' + e.message);
        }
    },

    nextId: function (kind) {
        var seq = this.db.seq;
        seq[kind] = (seq[kind] || 0) + 1;
        return seq[kind];
    },

    getRoute: function (id) {
        var found = null;
        Ext.each(this.db.routes, function (r) {
            if (String(r.id) === String(id)) { found = r; return false; }
        });
        return found;
    },

    getStop: function (id) {
        var found = null;
        Ext.each(this.db.stops, function (s) {
            if (String(s.id) === String(id)) { found = s; return false; }
        });
        return found;
    },

    // --- остановочные пункты ---

    addStop: function (data) {
        var me = this;
        var stop = {
            id: me.nextId('stop'),
            name: data.name || 'Остановка',
            desc: data.desc || '',
            lat: parseFloat(data.lat) || 0,
            lon: parseFloat(data.lon) || 0,
            radius: parseInt(data.radius, 10) || 100,
            minStop: data.minStop || '',
            maxStop: data.maxStop || '',
            transport: data.transport || 'Автобус'
        };
        me.db.stops.push(stop);
        me.saveDb();
        return stop;
    },

    updateStop: function (id, data) {
        var me = this;
        var stop = me.getStop(id);
        if (!stop) return null;
        Ext.apply(stop, data);
        stop.lat = parseFloat(stop.lat) || 0;
        stop.lon = parseFloat(stop.lon) || 0;
        stop.radius = parseInt(stop.radius, 10) || 100;
        me.saveDb();
        return stop;
    },

    deleteStop: function (id) {
        var me = this;
        me.db.stops = me.db.stops.filter(function (s) { return String(s.id) !== String(id); });
        Ext.each(me.db.routes, function (r) {
            r.stops = (r.stops || []).filter(function (rs) { return String(rs.stopId) !== String(id); });
        });
        me.saveDb();
    },

    // --- маршруты ---

    addRoute: function (data) {
        var me = this;
        var route = {
            id: me.nextId('route'),
            number: data.number || '',
            name: data.name || '',
            transport: data.transport || 'Автобус',
            status: data.status || 'project',
            lengthForward: parseFloat(data.lengthForward) || 0,
            lengthBackward: parseFloat(data.lengthBackward) || 0,
            stops: [],
            points: { forward: [], backward: [] },
            modes: []
        };
        me.db.routes.push(route);
        me.saveDb();
        return route;
    },

    updateRoute: function (id, data) {
        var me = this;
        var route = me.getRoute(id);
        if (!route) return null;
        Ext.apply(route, data);
        route.lengthForward = parseFloat(route.lengthForward) || 0;
        route.lengthBackward = parseFloat(route.lengthBackward) || 0;
        me.saveDb();
        return route;
    },

    deleteRoute: function (id) {
        var me = this;
        me.db.routes = me.db.routes.filter(function (r) { return String(r.id) !== String(id); });
        me.saveDb();
    },

    // --- остановки маршрута ---

    addStopToRoute: function (routeId, stopId, direction, control) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return;
        var exists = (route.stops || []).some(function (s) { return String(s.stopId) === String(stopId); });
        if (exists) {
            Ext.toast({ html: l('Остановка уже добавлена в маршрут'), align: 't', timeout: 2500 });
            return;
        }
        route.stops = route.stops || [];
        route.stops.push({
            stopId: stopId,
            direction: direction || 'forward',
            control: control ? 1 : 0
        });
        me.saveDb();
    },

    removeStopFromRoute: function (routeId, stopId) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return;
        route.stops = (route.stops || []).filter(function (s) { return String(s.stopId) !== String(stopId); });
        me.saveDb();
    },

    moveRouteStop: function (routeId, stopId, delta) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route || !route.stops) return;
        var idx = -1;
        Ext.each(route.stops, function (s, i) { if (String(s.stopId) === String(stopId)) { idx = i; return false; } });
        var to = idx + delta;
        if (idx < 0 || to < 0 || to >= route.stops.length) return;
        var item = route.stops.splice(idx, 1)[0];
        route.stops.splice(to, 0, item);
        me.saveDb();
    },

    updateRouteStop: function (routeId, stopId, data) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route || !route.stops) return;
        Ext.each(route.stops, function (s) {
            if (String(s.stopId) === String(stopId)) { Ext.apply(s, data); return false; }
        });
        me.saveDb();
    },

    // --- режимы работы (план рейсов) ---

    addMode: function (routeId, data) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return null;
        var mode = {
            id: me.nextId('mode'),
            days: data.days && data.days.length ? data.days : [1, 2, 3, 4, 5],
            dateFrom: data.dateFrom || '',
            dateTo: data.dateTo || '',
            trips: parseInt(data.trips, 10) || 0,
            status: data.status || 'project'
        };
        route.modes = route.modes || [];
        route.modes.push(mode);
        me.saveDb();
        return mode;
    },

    updateMode: function (routeId, modeId, data) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return;
        Ext.each(route.modes || [], function (m) {
            if (String(m.id) === String(modeId)) {
                Ext.apply(m, data);
                m.trips = parseInt(m.trips, 10) || 0;
                return false;
            }
        });
        me.saveDb();
    },

    deleteMode: function (routeId, modeId) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return;
        route.modes = (route.modes || []).filter(function (m) { return String(m.id) !== String(modeId); });
        me.saveDb();
    },

    // --- план / факт ---

    // План рейсов на конкретную дату: сумма активных режимов, покрывающих день
    plannedTripsForDate: function (route, date) {
        if (!route) return 0;
        var iso = this.dateToIso(date);
        var dow = date.getDay() === 0 ? 7 : date.getDay();
        var total = 0;
        Ext.each(route.modes || [], function (m) {
            if (m.status !== 'active') return;
            if (m.dateFrom && iso < m.dateFrom) return;
            if (m.dateTo && iso > m.dateTo) return;
            if (!Ext.Array.contains(m.days || [], dow)) return;
            total += parseInt(m.trips, 10) || 0;
        });
        return total;
    },

    dateToIso: function (d) {
        var m = ('0' + (d.getMonth() + 1)).slice(-2);
        var day = ('0' + d.getDate()).slice(-2);
        return d.getFullYear() + '-' + m + '-' + day;
    },

    getFact: function (routeId, iso) {
        var key = routeId + '|' + iso;
        return parseInt(this.db.facts[key], 10) || 0;
    },

    setFact: function (routeId, iso, value) {
        var key = routeId + '|' + iso;
        var n = parseInt(value, 10) || 0;
        if (n > 0) this.db.facts[key] = n;
        else delete this.db.facts[key];
        this.saveDb();
    },

    // Сводка план/факт за период
    buildPlanSummary: function (route, from, to) {
        var me = this;
        var rows = [];
        var plan = 0, fact = 0;
        var d = new Date(from.getTime());
        while (d <= to) {
            var iso = me.dateToIso(d);
            var p = me.plannedTripsForDate(route, d);
            var f = me.getFact(route.id, iso);
            rows.push({ date: iso, plan: p, fact: f, percent: p ? Math.round(f * 100 / p) : 0 });
            plan += p;
            fact += f;
            d.setDate(d.getDate() + 1);
        }
        return { rows: rows, plan: plan, fact: fact, percent: plan ? Math.round(fact * 100 / plan) : 0 };
    },


    // =====================================================================
    // КАРТА
    // =====================================================================

    getPilotMap: function () {
        try {
            if (window.getActiveTabMapContainer) {
                var active = window.getActiveTabMapContainer();
                if (active) return active;
            }
        } catch (e) { /* helper недоступен */ }
        return window.mapContainer || null;
    },

    getMapFrame: function () {
        if (window.skeleton) {
            return skeleton.mapframe || skeleton.map_frame || null;
        }
        return null;
    },

    refreshMapSize: function () {
        var map = this.getPilotMap();
        if (map && map.checkResize) {
            try { map.checkResize(); } catch (e) { /* not ready */ }
        }
    },

    clearMapLayers: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        Ext.each(me.state.mapLayers.routeStops || [], function (m) { if (m) map.map.removeLayer(m); });
        Ext.each(me.state.mapLayers.catalogStops || [], function (m) { if (m) map.map.removeLayer(m); });
        Ext.Object.each(me.state.mapLayers.routes || {}, function (k, l) { if (l) map.map.removeLayer(l); });
        Ext.Object.each(me.state.mapLayers.vehicles || {}, function (k, l) { if (l) map.map.removeLayer(l); });
        me.state.mapLayers.routeStops = [];
        me.state.mapLayers.catalogStops = [];
        me.state.mapLayers.routes = {};
        me.state.mapLayers.vehicles = {};
        me.clearDraft();
        me.hideStopPreview();
    },

    redrawMap: function () {
        var me = this;
        if (!me.state.isTabActive) return;
        if (me.state.panel === 'stops') {
            me.drawCatalogStops();
            me.clearRouteLayerOnly();
            return;
        }
        if (me.state.panel === 'editor' && me.state.editingRouteId) {
            me.drawRouteOnMap(me.state.editingRouteId);
            return;
        }
        me.clearRouteLayerOnly();
        me.drawVehicleMarkers();
    },

    clearRouteLayerOnly: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        Ext.each(me.state.mapLayers.routeStops || [], function (m) { if (m) map.map.removeLayer(m); });
        me.state.mapLayers.routeStops = [];
        Ext.Object.each(me.state.mapLayers.routes || {}, function (k, l) { if (l) map.map.removeLayer(l); });
        me.state.mapLayers.routes = {};
    },

    drawCatalogStops: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        Ext.each(me.state.mapLayers.routeStops || [], function (m) { if (m) map.map.removeLayer(m); });
        me.state.mapLayers.routeStops = [];
        Ext.each(me.state.mapLayers.catalogStops || [], function (m) { if (m) map.map.removeLayer(m); });
        me.state.mapLayers.catalogStops = [];

        Ext.each(me.db.stops || [], function (stop) {
            if (!stop.lat || !stop.lon) return;
            var radius = parseInt(stop.radius, 10) || 100;
            var circle = L.circle([stop.lat, stop.lon], {
                radius: radius,
                color: '#f59e0b', fillColor: '#fbbf24', fillOpacity: 0.18, weight: 2
            }).addTo(map.map);
            circle.bindTooltip(Ext.String.htmlEncode(stop.name), { direction: 'top', offset: [0, -6] });
            var dot = L.circleMarker([stop.lat, stop.lon], {
                radius: 5, color: '#b45309', fillColor: '#f59e0b', fillOpacity: 1, weight: 2
            }).addTo(map.map);
            dot.bindTooltip(Ext.String.htmlEncode(stop.name + ' · R ' + radius + ' м'),
                { direction: 'top', offset: [0, -6] });
            me.state.mapLayers.catalogStops.push(circle);
            me.state.mapLayers.catalogStops.push(dot);
        });
    },

    drawRouteOnMap: function (routeId, withStops) {
        var me = this;
        var map = me.getPilotMap();
        var route = me.getRoute(routeId);
        if (!map || !map.map || !route) return;

        me.clearRouteLayerOnly();

        // сохранённая трасса: сплошные линии, без точек вершин
        Ext.each(['forward', 'backward'], function (dir) {
            var pts = (route.points || {})[dir] || [];
            if (pts.length < 2) return;
            var line = L.polyline(pts.map(function (p) { return [p.lat, p.lon]; }), {
                color: dir === 'forward' ? '#2563eb' : '#dc2626',
                weight: 5,
                opacity: 0.9
            }).addTo(map.map);
            line.bindTooltip(dir === 'forward' ? l('Прямое направление') : l('Обратное направление'),
                { sticky: true });
            me.state.mapLayers.routes[dir] = line;
        });

        if (withStops === undefined) withStops = !!me.state.showRouteStops;
        if (withStops) me.drawRouteStops(route);

        me.drawVehicleMarkers();
    },

    drawRouteStops: function (route) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map || !route) return;
        var seq = 0;
        Ext.each(route.stops || [], function (rs) {
            var stop = me.getStop(rs.stopId);
            if (!stop || !stop.lat || !stop.lon) return;
            seq++;
            var color = rs.direction === 'forward' ? '#2563eb' : '#dc2626';
            var circle = L.circle([stop.lat, stop.lon], {
                radius: stop.radius || 100,
                color: color, fillColor: color, fillOpacity: 0.10, weight: 2
            }).addTo(map.map);
            var label = L.marker([stop.lat, stop.lon], {
                icon: L.divIcon({
                    className: 'pt-route-stop-label',
                    html: '<div class="pt-route-stop-label-inner' + (rs.control ? ' pt-control' : '') +
                          '" style="background:' + color + '">' + seq + '</div>',
                    iconSize: [24, 24], iconAnchor: [12, 12]
                })
            }).addTo(map.map);
            label.bindTooltip(Ext.String.htmlEncode(stop.name), { direction: 'top', offset: [0, -12] });
            me.state.mapLayers.routeStops.push(circle);
            me.state.mapLayers.routeStops.push(label);
        });
    },

    // --- рисование трассы ---

    startDraw: function (mode) {
        var me = this;
        if (mode !== 'stop' && !me.state.editingRouteId) {
            Ext.Msg.alert(l('Внимание'), l('Сначала откройте маршрут'));
            return;
        }
        var map = me.getPilotMap();
        if (!map || !map.map) return;

        me.cancelDraw(true);
        me.state.drawMode = mode;
        me.state.drawPoints = [];

        // скрываем сохранённую линию этого направления, пока рисуем новую
        if (mode === 'forward' || mode === 'backward') {
            var savedLine = me.state.mapLayers.routes[mode];
            if (savedLine) {
                map.map.removeLayer(savedLine);
                delete me.state.mapLayers.routes[mode];
            }
        }

        me._mapClickHandler = function (e) {
            if (mode === 'stop') {
                me.onStopMapClick(e.latlng);
                return;
            }
            me.state.drawPoints.push({ lat: e.latlng.lat, lon: e.latlng.lng });
            me.renderDraft();
        };
        map.map.on('click', me._mapClickHandler);

        if (mode === 'stop') {
            Ext.toast({
                html: l('Кликните на карте — откроется форма новой остановки с этими координатами'),
                align: 't', timeout: 4000
            });
            return;
        }

        map.map.doubleClickZoom.disable();
        Ext.toast({
            html: l('Кликайте по карте, добавляя точки трассы. Двойной клик — завершить'),
            align: 't', timeout: 4000
        });
        me.state._dblHandler = function () { me.finishDraw(); };
        map.map.on('dblclick', me.state._dblHandler);
    },

    // Клик по карте в режиме добавления остановки: точка + форма с координатами
    onStopMapClick: function (latlng) {
        var me = this;
        me.cancelDraw(true);
        me.state.pendingStop = { lat: latlng.lat, lon: latlng.lng };
        if (me.leftContent && me.leftContent.getLayout() && me.stopsPanel) {
            me.leftContent.getLayout().setActiveItem(me.stopsPanel);
            me.state.panel = 'stops';
        }
        me.stopsPanel.openStopForm(null, {
            lat: Math.round(latlng.lat * 1000000) / 1000000,
            lon: Math.round(latlng.lng * 1000000) / 1000000
        });
    },

    // Предпросмотр остановки на карте: окружность радиуса геозоны + центр
    showStopPreview: function (lat, lon, radius) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        me.hideStopPreview();
        var r = parseInt(radius, 10) || 100;
        me._previewCircle = L.circle([lat, lon], {
            radius: r,
            color: '#f59e0b',
            fillColor: '#fbbf24',
            fillOpacity: 0.25,
            weight: 2
        }).addTo(map.map);
        me._previewMarker = L.circleMarker([lat, lon], {
            radius: 6, color: '#b45309', fillColor: '#f59e0b', fillOpacity: 1, weight: 2
        }).addTo(map.map);
        if (map.setMapCenter) {
            map.setMapCenter(lat, lon, { zoom: 16 });
        } else if (map.map.setView) {
            map.map.setView([lat, lon], 16);
        }
    },

    updateStopPreviewRadius: function (radius) {
        var me = this;
        var r = parseInt(radius, 10) || 100;
        if (me._previewCircle && me._previewCircle.setRadius) {
            me._previewCircle.setRadius(r);
        }
    },

    hideStopPreview: function () {
        var me = this;
        var map = me.getPilotMap();
        if (map && map.map) {
            if (me._previewCircle) map.map.removeLayer(me._previewCircle);
            if (me._previewMarker) map.map.removeLayer(me._previewMarker);
        }
        me._previewCircle = null;
        me._previewMarker = null;
    },


    renderDraft: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;

        if (me.state.mapLayers.draft) {
            map.map.removeLayer(me.state.mapLayers.draft);
            me.state.mapLayers.draft = null;
        }
        Ext.each(me.state.mapLayers.draftMarkers || [], function (m) { map.map.removeLayer(m); });
        me.state.mapLayers.draftMarkers = [];

        var pts = me.state.drawPoints;
        if (!pts.length) return;

        // во время рисования линия пунктирная
        if (pts.length > 1) {
            me.state.mapLayers.draft = L.polyline(pts.map(function (p) { return [p.lat, p.lon]; }), {
                color: me.state.drawMode === 'backward' ? '#dc2626' : '#0ea5e9',
                weight: 4,
                dashArray: '6, 6'
            }).addTo(map.map);
        }

        Ext.each(pts, function (p, idx) {
            var marker = L.marker([p.lat, p.lon], {
                draggable: true,
                icon: L.divIcon({
                    className: 'pt-draft-point',
                    html: '<div class="pt-draft-point-dot" style="background:' +
                          (me.state.drawMode === 'backward' ? '#dc2626' : '#0ea5e9') + '"></div>',
                    iconSize: [16, 16], iconAnchor: [8, 8]
                }),
                zIndexOffset: 1200
            }).addTo(map.map);

            marker.on('dragend', function () {
                var ll = marker.getLatLng();
                me.state.drawPoints[idx] = { lat: ll.lat, lon: ll.lng };
                me.renderDraft();
                me.refreshTraceInfo();
            });
            marker.on('click', function () {
                me.removeDraftPoint(idx);
            });
            marker.bindTooltip(l('Перетащите, чтобы изменить · клик — удалить'),
                { direction: 'top', offset: [0, -10] });
            me.state.mapLayers.draftMarkers.push(marker);
        });
    },

    removeDraftPoint: function (idx) {
        var me = this;
        if (!me.state.drawMode) return;
        if (idx < 0 || idx >= me.state.drawPoints.length) return;
        me.state.drawPoints.splice(idx, 1);
        me.renderDraft();
        me.refreshTraceInfo();
    },

    undoLastPoint: function () {
        var me = this;
        if (!me.state.drawMode || !me.state.drawPoints.length) {
            Ext.toast({ html: l('Нет активного рисования'), align: 't', timeout: 1800 });
            return;
        }
        me.state.drawPoints.pop();
        me.renderDraft();
        me.refreshTraceInfo();
    },

    refreshTraceInfo: function () {
        if (this.editorPanel && this.editorPanel.updateTraceInfo) {
            this.editorPanel.updateTraceInfo();
        }
    },

    finishDraw: function () {
        var me = this;
        var route = me.getRoute(me.state.editingRouteId);
        var mode = me.state.drawMode;
        if (mode && mode !== 'stop' && me.state.drawPoints.length < 2) {
            Ext.Msg.alert(l('Внимание'), l('Для сохранения трассы нужно минимум две точки'));
            return;
        }
        if (route && (mode === 'forward' || mode === 'backward') && me.state.drawPoints.length >= 2) {
            route.points = route.points || { forward: [], backward: [] };
            route.points[mode] = me.state.drawPoints.slice();
            route['length' + (mode === 'forward' ? 'Forward' : 'Backward')] =
                Math.round(me.polylineLength(route.points[mode]) * 10) / 10;
            me.saveDb();
            Ext.toast({ html: l('Трасса сохранена'), align: 't', timeout: 2000 });
        }
        me.cancelDraw(true);
        me.drawRouteOnMap(me.state.editingRouteId);
        if (me.editorPanel) me.editorPanel.refreshAll();
    },

    cancelDraw: function (silent) {
        var me = this;
        var map = me.getPilotMap();
        if (map && map.map) {
            if (me._mapClickHandler) map.map.off('click', me._mapClickHandler);
            if (me.state._dblHandler) map.map.off('dblclick', me.state._dblHandler);
            if (map.map.doubleClickZoom) map.map.doubleClickZoom.enable();
        }
        me._mapClickHandler = null;
        me.state._dblHandler = null;
        me.state.drawMode = null;
        me.state.drawPoints = [];
        me.clearDraft();
        if (!silent) Ext.toast({ html: l('Рисование отменено'), align: 't', timeout: 1500 });
    },

    clearDraft: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        if (me.state.mapLayers.draft) { map.map.removeLayer(me.state.mapLayers.draft); me.state.mapLayers.draft = null; }
        Ext.each(me.state.mapLayers.draftMarkers || [], function (m) { map.map.removeLayer(m); });
        me.state.mapLayers.draftMarkers = [];
    },

    polylineLength: function (pts) {
        var total = 0;
        for (var i = 1; i < pts.length; i++) {
            total += this.distanceKm(pts[i - 1], pts[i]);
        }
        return total;
    },

    distanceKm: function (a, b) {
        var R = 6371;
        var dLat = (b.lat - a.lat) * Math.PI / 180;
        var dLon = (b.lon - a.lon) * Math.PI / 180;
        var la1 = a.lat * Math.PI / 180;
        var la2 = b.lat * Math.PI / 180;
        var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * R * Math.asin(Math.sqrt(h));
    },

    finishStopByClick: function () {
        var me = this;
        var p = me.state.drawPoints[me.state.drawPoints.length - 1];
        me.cancelDraw(true);
        if (!p) return;
        me.stopsPanel.openStopForm(null, { lat: p.lat, lon: p.lon });
    },

    // =====================================================================
    // ТС ИЗ PILOT
    // =====================================================================
    vehicleSources: [
        { url: '/ax/tree.php', params: { vehs: 1, state: 1, lat: 1, lon: 1, dir: 1, speed: 1 }, label: 'tree.php' },
        { url: '/backend/api.php', params: { cmd: 'vehicles', node: 1 }, label: 'admin api' }
    ],

    loadVehiclesFromPilot: function (callback) {
        this.loadVehiclesFromSource(0, callback);
    },

    loadVehiclesFromSource: function (index, callback) {
        var me = this;
        var sources = me.vehicleSources;
        if (!sources || index >= sources.length) {
            if (callback) callback.call(me, me.state.pilotVehicles || []);
            return;
        }
        var src = sources[index];
        Ext.Ajax.request({
            url: src.url,
            params: src.params,
            timeout: 20000,
            success: function (resp) {
                var text = resp.responseText || '';
                var data = null;
                try { data = Ext.decode(text); } catch (e) { data = null; }
                var vehicles = me.parsePilotVehicles(data);
                if (vehicles.length) {
                    me.state.pilotVehicles = vehicles;
                    me.state.vehiclesSource = src.label;
                    me.state.vehiclesDebug.push(src.label + ': ' + vehicles.length + ' объектов');
                    if (callback) callback.call(me, vehicles);
                } else {
                    me.state.vehiclesDebug.push(src.label + ': 0 (' + text.slice(0, 120) + ')');
                    me.loadVehiclesFromSource(index + 1, callback);
                }
            },
            failure: function (resp) {
                me.state.vehiclesDebug.push(src.label + ': ошибка ' + (resp && resp.status ? resp.status : ''));
                me.loadVehiclesFromSource(index + 1, callback);
            }
        });
    },

    parsePilotVehicles: function (data) {
        var out = [];
        var seen = {};

        function add(obj, group) {
            if (!obj || typeof obj !== 'object') return;
            var id = obj.id != null ? obj.id : (obj.agentid != null ? obj.agentid : obj.veh_id);
            if (id == null || id === '') return;
            // папки дерева не являются объектами мониторинга
            var idStr = String(id);
            var icon = String(obj.iconCls || '');
            if (/^f\d+$/i.test(idStr) || icon.toLowerCase().indexOf('folder') >= 0) return;
            if (obj.typeid === 0 && Ext.isArray(obj.children)) return;
            var key = String(id);
            if (seen[key]) return;
            seen[key] = true;
            var number = obj.number || obj.vehiclenumber || obj.plate || obj.name || obj.text || ('ID ' + id);
            var lat = obj.lat != null ? obj.lat : (obj.latitude != null ? obj.latitude : 0);
            var lon = obj.lon != null ? obj.lon : (obj.lng != null ? obj.lng : (obj.longitude != null ? obj.longitude : 0));
            out.push({
                id: id,
                number: number,
                group: obj.folder || obj.group || group || '',
                lat: parseFloat(lat) || 0,
                lon: parseFloat(lon) || 0,
                online: obj.state === 1 || obj.online === true || obj.on === 1
            });
        }

        function walk(items, group) {
            if (!Ext.isArray(items)) return;
            Ext.each(items, function (item) {
                if (!item || typeof item !== 'object') return;
                var children = item.children || (item.veh && item.veh.children);
                if (Ext.isArray(children) && children.length) {
                    walk(children, item.name || item.text || item.folder || group);
                    return;
                }
                add(item.veh || item.vehicle || item, item.folder || group);
            });
        }

        if (Ext.isArray(data)) walk(data, '');
        else if (data && Ext.isArray(data.data)) walk(data.data, '');
        else if (data && Ext.isArray(data.list)) walk(data.list, '');
        else if (data && Ext.isArray(data.vehicles)) walk(data.vehicles, '');
        return out;
    },

    findPilotVehicle: function (id) {
        var found = null;
        Ext.each(this.state.pilotVehicles || [], function (v) {
            if (String(v.id) === String(id)) { found = v; return false; }
        });
        return found;
    },

    routeLabel: function (route) {
        if (!route) return '?';
        return String(route.number || route.name || '?').trim() || '?';
    },

    drawVehicleMarkers: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;

        Ext.Object.each(me.state.mapLayers.vehicles || {}, function (k, m) { if (m) map.map.removeLayer(m); });
        me.state.mapLayers.vehicles = {};

        Ext.each(me.db.routes || [], function (route) {
            Ext.each(route.vehicles || [], function (bound) {
                var veh = me.findPilotVehicle(bound.id);
                if (!veh || !veh.lat || !veh.lon) return;
                var label = me.routeLabel(route);
                var marker = L.marker([veh.lat, veh.lon], {
                    icon: L.divIcon({
                        className: 'pt-vehicle-marker',
                        html: '<div class="pt-vehicle-marker-body"><div class="pt-vehicle-marker-num">' +
                              Ext.String.htmlEncode(label) + '</div></div>',
                        iconSize: [46, 40], iconAnchor: [23, 38]
                    }),
                    zIndexOffset: 1000
                }).addTo(map.map);
                marker.bindTooltip(Ext.String.htmlEncode(veh.number + ' · маршрут ' + label),
                    { direction: 'top', offset: [0, -34], className: 'pt-vehicle-tooltip' });
                me.state.mapLayers.vehicles[route.id + '_' + veh.id] = marker;
            });
        });
    },

    bindVehicleToRoute: function (routeId, vehicle) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return;
        route.vehicles = route.vehicles || [];
        var exists = route.vehicles.some(function (v) { return String(v.id) === String(vehicle.id); });
        if (!exists) {
            route.vehicles.push({ id: vehicle.id, number: vehicle.number });
            me.saveDb();
        }
        me.drawVehicleMarkers();
    },

    unbindVehicleFromRoute: function (routeId, vehicleId) {
        var me = this;
        var route = me.getRoute(routeId);
        if (!route) return;
        route.vehicles = (route.vehicles || []).filter(function (v) { return String(v.id) !== String(vehicleId); });
        me.saveDb();
        me.drawVehicleMarkers();
    },


    // =====================================================================
    // РЕДАКТОР: ОТКРЫТИЕ, ЗАКРЫТИЕ, ПЕРЕСЧЁТ
    // =====================================================================

    openRoute: function (routeId) {
        var me = this;
        var route;
        if (routeId) {
            route = me.getRoute(routeId);
            if (!route) return;
        } else {
            route = me.addRoute({ number: '', name: l('Новый маршрут'), status: 'project' });
        }
        me.state.editingRouteId = route.id;
        me.state.selectedRouteId = route.id;
        me.state.panel = 'editor';
        me.state.showRouteStops = false;
        if (me.leftContent.getLayout().setActiveItem) {
            me.leftContent.getLayout().setActiveItem(me.editorPanel);
        }
        me.editorPanel.refreshAll();
        me.drawRouteOnMap(route.id);
        me.refreshDocks();
        me.fitRouteBounds(route);
    },

    fitRouteBounds: function (route) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map || !route) return;
        var pts = [];
        Ext.each(['forward', 'backward'], function (dir) {
            pts = pts.concat(((route.points || {})[dir]) || []);
        });
        if (!pts.length) {
            Ext.each(route.stops || [], function (rs) {
                var s = me.getStop(rs.stopId);
                if (s && s.lat) pts.push({ lat: s.lat, lon: s.lon });
            });
        }
        try {
            if (pts.length > 1) {
                map.map.fitBounds(L.latLngBounds(pts.map(function (p) { return [p.lat, p.lon]; })),
                    { padding: [40, 40], maxZoom: 15 });
            } else if (pts.length === 1) {
                if (map.setMapCenter) map.setMapCenter(pts[0].lat, pts[0].lon, { zoom: 14 });
                else map.map.setView([pts[0].lat, pts[0].lon], 14);
            }
        } catch (e) { /* fitBounds может не поддерживаться */ }
    },

    closeEditor: function () {
        var me = this;
        me.cancelDraw(true);
        me.state.editingRouteId = null;
        me.showPanel('routes');
    },

    clearEditLayers: function () {
        this.clearRouteLayerOnly();
    },

    refreshRoutesGrid: function () {
        var me = this;
        if (!me.routesPanel || !me.routesPanel.store) return;
        var today = new Date();
        var rows = [];
        Ext.each(me.db.routes || [], function (r) {
            var plan = me.plannedTripsForDate(r, today);
            var fact = me.getFact(r.id, me.dateToIso(today));
            rows.push({
                id: r.id,
                number: r.number || '',
                name: r.name || '',
                status: r.status || 'project',
                stopsCount: (r.stops || []).length,
                vehiclesCount: (r.vehicles || []).length,
                plan: plan,
                percent: plan ? Math.round(fact * 100 / plan) : 0
            });
        });
        me.routesPanel.store.loadData(rows);
    },

    refreshStopsGrid: function () {
        if (this.stopsPanel) this.stopsPanel.refreshGrid();
    },

    refreshPlanPanel: function () {
        if (this.planPanel) this.planPanel.refresh();
    },


    // =====================================================================
    // ДОК-ПАНЕЛИ: МНЕМОСХЕМА СПРАВА, ГРАФИК ПЛАН/ФАКТ СНИЗУ
    // =====================================================================

    createDockPanels: function () {
        var me = this;
        if (me.docksReady || me.docksCreating) return;
        me.docksCreating = true;

        var frame = me.getMapFrame();
        if (!frame || !frame.rendered) {
            me.dockAttempts = (me.dockAttempts || 0) + 1;
            me.docksCreating = false;
            if (me.dockAttempts <= 20) setTimeout(function () { me.createDockPanels(); }, 300);
            return;
        }

        me.memoPanel = Ext.create('Store.passenger_transit.view.MemoPanel', { module: me });
        me.chartPanel = Ext.create('Store.passenger_transit.view.ChartPanel', { module: me });

        me.memoDock = Ext.create('Ext.panel.Panel', {
            title: l('Мнемосхема маршрута'),
            cls: 'pt-dock pt-dock-memo',
            header: { height: 32, titleAlign: 'left' },
            border: false, layout: 'fit', hidden: true,
            width: 340,
            items: [me.memoPanel]
        });

        me.chartDock = Ext.create('Ext.panel.Panel', {
            title: l('План и исполнение рейсов'),
            cls: 'pt-dock pt-dock-timeline',
            header: { height: 32, titleAlign: 'left' },
            border: false, layout: 'fit', hidden: true,
            height: 230,
            items: [me.chartPanel]
        });

        if (Ext.isFunction(frame.addDocked)) {
            try {
                frame.addDocked([me.chartDock, me.memoDock]);
                me.dockMode = 'frame';
            } catch (e) {
                me.dockMode = null;
            }
        }
        if (!me.dockMode && !me.mountDocksAsOverlay()) {
            me.docksCreating = false;
            return;
        }
        if (!me.dockMode) me.dockMode = 'overlay';

        me.docksReady = true;
        me.docksCreating = false;
        if (me.state.isTabActive) me.showDockedPanels();
    },

    mountDocksAsOverlay: function () {
        var me = this;
        var map = me.getPilotMap();
        var leaflet = map && (map.getMap ? map.getMap() : map.map);
        var el = leaflet && leaflet.getContainer ? leaflet.getContainer() : null;
        var host = el ? el.parentElement : null;
        if (!host) return false;
        var hostEl = Ext.get(host);
        if (hostEl.getStyle('position') === 'static') hostEl.setStyle('position', 'relative');
        var bottom = Ext.DomHelper.append(host, { tag: 'div', cls: 'pt-dock-overlay pt-dock-overlay-bottom' }, true);
        var right = Ext.DomHelper.append(host, { tag: 'div', cls: 'pt-dock-overlay pt-dock-overlay-right' }, true);
        me.chartDock.render(bottom);
        me.memoDock.render(right);
        return true;
    },

    showDockedPanels: function () {
        var me = this;
        if (!me.docksReady) return;
        if (me.chartDock) me.chartDock.show();
        if (me.memoDock) me.memoDock.show();
        me.relayoutMap();
        me.refreshDocks();
    },

    hideDockedPanels: function () {
        var me = this;
        if (!me.docksReady) return;
        if (me.chartDock) me.chartDock.hide();
        if (me.memoDock) me.memoDock.hide();
        me.relayoutMap();
    },

    relayoutMap: function () {
        var me = this;
        var frame = me.getMapFrame();
        if (frame && frame.updateLayout) {
            try { frame.updateLayout(); } catch (e) { /* ignore */ }
        }
        setTimeout(function () { me.refreshMapSize(); }, 60);
        setTimeout(function () { me.refreshMapSize(); }, 300);
    },

    refreshDocks: function () {
        var me = this;
        if (me.memoPanel) me.memoPanel.renderRoute(me.getRoute(me.state.selectedRouteId || me.state.editingRouteId));
        if (me.chartPanel) {
            var route = me.getRoute(me.state.selectedRouteId || me.state.editingRouteId);
            me.chartPanel.renderPlan(route);
        }
    },

    // =====================================================================
    // AI УЧЁТ: BLE-МЕТКИ НА КОНЕЧНЫХ
    // =====================================================================

    getBleRoutes: function () {
        if (!Ext.isArray(this.db.bleRoutes)) this.db.bleRoutes = [];
        return this.db.bleRoutes;
    },

    addBleRoute: function (data) {
        var me = this;
        var item = {
            id: me.nextId('ble'),
            number: String(data.number || '').trim(),
            name: String(data.name || '').trim(),
            t1: { name: String(data.t1name || '').trim(), tag: String(data.t1tag || '').trim() },
            t2: { name: String(data.t2name || '').trim(), tag: String(data.t2tag || '').trim() }
        };
        me.getBleRoutes().push(item);
        me.saveDb();
        return item;
    },

    updateBleRoute: function (id, data) {
        var me = this;
        var found = null;
        Ext.each(me.getBleRoutes(), function (r) { if (String(r.id) === String(id)) { found = r; return false; } });
        if (!found) return null;
        found.number = String(data.number || found.number);
        found.name = String(data.name || '');
        found.t1 = { name: String(data.t1name || ''), tag: String(data.t1tag || '').trim() };
        found.t2 = { name: String(data.t2name || ''), tag: String(data.t2tag || '').trim() };
        me.saveDb();
        return found;
    },

    deleteBleRoute: function (id) {
        var me = this;
        me.db.bleRoutes = me.getBleRoutes().filter(function (r) { return String(r.id) !== String(id); });
        me.saveDb();
    },

    getBleRoute: function (id) {
        var found = null;
        Ext.each(this.getBleRoutes(), function (r) { if (String(r.id) === String(id)) { found = r; return false; } });
        return found;
    },

    // ---- загрузка сырых точек и подсчёт рейсов ----

    // Источники данных в кабинете PILOT (сессионные, без Basic-авторизации).
    // /api/api.php намеренно не используется: он требует Basic Auth и браузер
    // показывает окно ввода логина/пароля.
    bleSourceCandidates: function (agentId, start, end) {
        return [
            { label: 'rep/get_trips', url: '/ax/rep.php', params: { cmd: 'get_trips', agentid: agentId, ts: start, te: end } },
            { label: 'rep/get_points', url: '/ax/rep.php', params: { cmd: 'get_points', agentid: agentId, ts: start, te: end } },
            { label: 'rep/get_track', url: '/ax/rep.php', params: { cmd: 'get_track', agentid: agentId, ts: start, te: end } },
            { label: 'rep/get_history', url: '/ax/rep.php', params: { cmd: 'get_history', agentid: agentId, ts: start, te: end } },
            { label: 'rep/get_trips(from/to)', url: '/ax/rep.php', params: { cmd: 'get_trips', agentid: agentId, from: start, to: end } }
        ];
    },

    // Приводим ответ к массиву точек
    normalizePoints: function (data) {
        if (Ext.isArray(data)) return data;
        if (!data || typeof data !== 'object') return null;
        var keys = ['data', 'points', 'list', 'rows', 'track', 'items', 'result'];
        for (var i = 0; i < keys.length; i++) {
            if (Ext.isArray(data[keys[i]])) return data[keys[i]];
        }
        return null;
    },

    hasTriggerData: function (arr) {
        if (!arr || !arr.length) return false;
        var first = arr[0] || {};
        return !!(first.triggerdata || first.triggerData || first.inputs || first.sensors);
    },

    fetchVehiclePoints: function (agentId, start, end, callback) {
        var me = this;
        var list = me.bleSourceCandidates(agentId, start, end);
        var idx = 0;

        function tryNext() {
            if (idx >= list.length) { callback(null); return; }
            var src = list[idx++];
            Ext.Ajax.request({
                url: src.url,
                params: src.params,
                timeout: 45000,
                success: function (resp) {
                    var data = null;
                    try { data = Ext.decode(resp.responseText); } catch (e) { data = null; }
                    var arr = me.normalizePoints(data);
                    if (arr && me.hasTriggerData(arr)) { callback(arr); return; }
                    tryNext();
                },
                failure: function () { tryNext(); }
            });
        }
        tryNext();
    },

    // Список отчётов PILOT (сессионный эндпоинт кабинета)
    fetchPilotReports: function (callback) {
        var me = this;
        Ext.Ajax.request({
            url: '/ax/get_reports_list.php',
            timeout: 30000,
            success: function (resp) {
                var data = null;
                try { data = Ext.decode(resp.responseText); } catch (e) { data = null; }
                callback(Ext.isArray(data) ? data : null);
            },
            failure: function () { callback(null); }
        });
    },

    // Пробный запуск отчёта: показывает, что отчёт возвращает
    runPilotReport: function (reportId, dateIso, vehId, callback) {
        var me = this;
        var d = String(dateIso).split('-');
        var ddmm = d[2] + '.' + d[1] + '.' + d[0];
        var veh = (vehId === null || vehId === undefined) ? ((me.state.pilotVehicles[0] || {}).id || '') : vehId;
        Ext.Ajax.request({
            url: '/ax/reports.php',
            method: 'POST',
            timeout: 120000,
            params: {
                cont_time: 120, type: 1, group: 1,
                start_date: ddmm, stop_date: ddmm,
                start_time: '00:00', stop_time: '23:59',
                veh_id: veh, lang: 'ru', report_type: reportId,
                explode: 1, drivers_id: ''
            },
            success: function (resp) { callback(resp.status, resp.responseText || ''); },
            failure: function (resp) {
                var text = '';
                try { text = resp && resp.responseText ? resp.responseText : ''; } catch (e) { text = ''; }
                callback(resp && resp.status ? resp.status : '?', text);
            }
        });
    },

    // Диагностика источников: что реально отвечает кабинет
    probeBleSources: function (callback) {
        var me = this;
        var vehicles = me.state.pilotVehicles || [];
        var veh = vehicles[0];
        if (!veh) { callback([{ label: 'объекты', info: 'список ТС пуст — /ax/tree.php ничего не вернул' }]); return; }

        var day = new Date(Date.now() - 86400000);
        var iso = me.dateToIso(day);
        var start = me.isoToTs(iso, true);
        var end = me.isoToTs(iso, false);
        var list = me.bleSourceCandidates(veh.id, start, end);
        list.push({ label: 'reports:get_reports_list', url: '/ax/get_reports_list.php', params: {} });
        list.push({ label: 'track_get', url: '/ax/track_get.php', params: { agent_id: veh.id, ts: start, te: end } });
        list.push({
            label: 'tracks_get_history', url: '/ax/tracks_get_history.php',
            params: {
                start: me.formatDdMm(me.isoToTs(iso, true) * 1000),
                end: me.formatDdMm(me.isoToTs(iso, false) * 1000),
                vehs: veh.id, weekdays: 1, weekend: 1, parkings: 1
            }
        });
        list.push({ label: 'tree (объекты)', url: '/ax/tree.php', params: { vehs: 1, lat: 1, lon: 1, state: 1 } });

        var out = [];
        var i = 0;
        out.push({
            label: 'объекты (разобрано)',
            info: 'загружено ТС: ' + ((me.state.pilotVehicles || []).length) +
                  (veh ? ' · первый: ' + veh.number + ' (id ' + veh.id + ')' : '')
        });

        function next() {
            if (i >= list.length) { callback(out, veh); return; }
            var src = list[i++];
            Ext.Ajax.request({
                url: src.url,
                params: src.params,
                timeout: 30000,
                success: function (resp) {
                    var text = resp.responseText || '';
                    var arr = null;
                    try { arr = me.normalizePoints(Ext.decode(text)); } catch (e) { arr = null; }
                    out.push({
                        label: src.label,
                        info: 'HTTP ' + resp.status + ' · ' + text.length + ' симв. · ' +
                              (arr ? (arr.length + ' записей, triggerdata: ' + (me.hasTriggerData(arr) ? 'да' : 'нет'))
                                   : 'массив не найден') +
                              ' · ' + text.slice(0, 320).replace(/\s+/g, ' ')
                    });
                    next();
                },
                failure: function (resp) {
                    var text = '';
                    try { text = resp && resp.responseText ? String(resp.responseText).slice(0, 140) : ''; } catch (e) { text = ''; }
                    out.push({ label: src.label, info: 'HTTP ' + (resp && resp.status ? resp.status : '?') + ' · ' + text });
                    next();
                }
            });
        }
        next();
    },

    // последовательность посещений меток: соседние дубли в пределах 5 минут схлопываются
    extractBleVisits: function (points) {
        var visits = [];
        var lastTag = null;
        var lastTs = 0;
        Ext.each(points || [], function (p) {
            var ts = parseInt(p.unixtimestamp, 10) || 0;
            var td = p.triggerdata || '';
            var m = td.match(/(?:^|;)IButton=([0-9A-Fa-f]+)/);
            if (!m) return;
            var tag = m[1];
            if (!tag || tag === '0') return;
            if (lastTag === tag && ts - lastTs <= 300) { lastTs = ts; return; }
            visits.push({ tag: tag, ts: ts });
            lastTag = tag;
            lastTs = ts;
        });
        return visits;
    },

    // рейсы между двумя конечными метками
    countBleTrips: function (visits, t1, t2) {
        var a = String(t1 || '').trim();
        var b = String(t2 || '').trim();
        if (!a || !b) return { trips: 0, a2b: 0, b2a: 0, first: 0, last: 0, legs: [] };
        var events = [];
        Ext.each(visits, function (v) {
            var side = (v.tag === a) ? 'A' : (v.tag === b ? 'B' : null);
            if (!side) return;
            if (!events.length || events[events.length - 1].side !== side) {
                events.push({ side: side, ts: v.ts });
            }
        });
        var a2b = 0, b2a = 0, legs = [];
        for (var i = 1; i < events.length; i++) {
            var from = events[i - 1], to = events[i];
            if (from.side === 'A') a2b++; else b2a++;
            legs.push({ from: from.side, to: to.side, dep: from.ts, arr: to.ts });
        }
        return {
            trips: legs.length,
            a2b: a2b,
            b2a: b2a,
            first: legs.length ? legs[0].dep : 0,
            last: legs.length ? legs[legs.length - 1].arr : 0,
            legs: legs
        };
    },

    // Полный расчёт отчёта по BLE-маршрутам за дату
    computeBleReport: function (dateIso, progress, done) {
        var me = this;
        var routes = me.getBleRoutes();
        var vehicles = me.state.pilotVehicles || [];
        if (!routes.length) { done({ error: 'no-routes' }); return; }
        if (!vehicles.length) { done({ error: 'no-vehicles' }); return; }

        var start = me.isoToTs(dateIso, true);
        var end = me.isoToTs(dateIso, false);
        var index = 0;
        var report = { date: dateIso, routes: [], processed: 0, total: vehicles.length };

        Ext.each(routes, function (r) {
            report.routes.push({
                id: r.id, number: r.number, name: r.name,
                t1: r.t1, t2: r.t2, buses: [], totalTrips: 0, busCount: 0
            });
        });

        function step() {
            if (index >= vehicles.length) {
                Ext.each(report.routes, function (r) {
                    r.buses.sort(function (a, b) { return b.trips - a.trips; });
                    r.busCount = r.buses.length;
                    r.totalTrips = 0;
                    Ext.each(r.buses, function (b) { r.totalTrips += b.trips; });
                });
                done(report);
                return;
            }
            var veh = vehicles[index++];
            if (progress) progress(index, vehicles.length, veh);
            me.fetchVehiclePoints(veh.id, start, end, function (points) {
                report.processed++;
                if (points && points.length) {
                    var visits = me.extractBleVisits(points);
                    var best = null, bestTrips = 0;
                    Ext.each(report.routes, function (r) {
                        var res = me.countBleTrips(visits, r.t1.tag, r.t2.tag);
                        if (res.trips > bestTrips) { bestTrips = res.trips; best = { route: r, res: res }; }
                    });
                    if (best && bestTrips > 0) {
                        best.route.buses.push({
                            id: veh.id,
                            number: veh.number,
                            trips: best.res.trips,
                            a2b: best.res.a2b,
                            b2a: best.res.b2a,
                            first: best.res.first,
                            last: best.res.last,
                            legs: best.res.legs || []
                        });
                    }
                }
                setTimeout(step, 30);
            });
        }
        step();
    },

    formatDdMm: function (ms) {
        var d = new Date(ms);
        var p = function (n) { return ('0' + n).slice(-2); };
        return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' +
               p(d.getHours()) + ':' + p(d.getMinutes());
    },

    isoToTs: function (iso, startOfDay) {
        var parts = String(iso).split('-');
        var d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10),
            startOfDay ? 0 : 23, startOfDay ? 0 : 59, startOfDay ? 0 : 59);
        return Math.floor(d.getTime() / 1000);
    },

    formatTime: function (ts) {
        if (!ts) return '—';
        var d = new Date(ts * 1000);
        var hh = ('0' + d.getHours()).slice(-2);
        var mm = ('0' + d.getMinutes()).slice(-2);
        return hh + ':' + mm;
    },
});

// ============================================================================
// VIEW: Панель маршрутов
// ============================================================================
Ext.define('Store.passenger_transit.view.RoutesPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-routes-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;

        me.store = Ext.create('Ext.data.Store', {
            fields: ['id', 'number', 'name', 'status', 'stopsCount', 'vehiclesCount', 'plan', 'percent'],
            data: []
        });

        me.grid = Ext.create('Ext.grid.Panel', {
            store: me.store,
            border: false,
            cls: 'pt-routes-grid',
            columns: [
                { text: l('№'), dataIndex: 'number', width: 60 },
                { text: l('Маршрут'), dataIndex: 'name', flex: 1 },
                {
                    text: l('Статус'), dataIndex: 'status', width: 90,
                    renderer: function (v) {
                        var map = { active: l('Активный'), project: l('Проект'), archive: l('Архив') };
                        var cls = v === 'active' ? 'pt-status-active' : (v === 'archive' ? 'pt-status-archive' : 'pt-status-project');
                        return '<span class="pt-status ' + cls + '">' + (map[v] || v) + '</span>';
                    }
                },
                { text: l('Ост.'), dataIndex: 'stopsCount', width: 55, align: 'center' },
                { text: l('ТС'), dataIndex: 'vehiclesCount', width: 45, align: 'center' },
                { text: l('План'), dataIndex: 'plan', width: 60, align: 'center' },
                {
                    text: l('%'), dataIndex: 'percent', width: 60, align: 'center',
                    renderer: function (v) {
                        var cls = v >= 90 ? 'pt-plan-good' : (v >= 50 ? 'pt-plan-mid' : 'pt-plan-bad');
                        return '<span class="pt-plan-pct ' + cls + '">' + v + '%</span>';
                    }
                }
            ],
            listeners: {
                itemdblclick: function (grid, rec) { me.module.openRoute(rec.get('id')); },
                selectionchange: function (sel, recs) {
                    if (recs.length) {
                        me.module.state.selectedRouteId = recs[0].get('id');
                        me.module.state.showRouteStops = false;
                        me.module.drawRouteOnMap(recs[0].get('id'));
                        me.module.refreshDocks();
                    }
                }
            }
        });

        me.tbar = [
            {
                text: l('Добавить'), iconCls: 'fa fa-plus',
                handler: function () { me.module.openRoute(null); }
            },
            {
                text: l('Открыть'), iconCls: 'fa fa-pen',
                handler: function () {
                    var sel = me.grid.getSelectionModel().getSelection();
                    if (sel.length) me.module.openRoute(sel[0].get('id'));
                }
            },
            '->',
            {
                text: l('Удалить'), iconCls: 'fa fa-trash',
                handler: function () {
                    var sel = me.grid.getSelectionModel().getSelection();
                    if (!sel.length) return;
                    Ext.Msg.confirm(l('Удаление'), l('Удалить маршрут?'), function (btn) {
                        if (btn === 'yes') { me.module.deleteRoute(sel[0].get('id')); me.module.refreshRoutesGrid(); }
                    });
                }
            }
        ];

        me.items = [me.grid];
        me.callParent(arguments);
    }
});


// ============================================================================
// VIEW: Редактор маршрута
// ============================================================================
Ext.define('Store.passenger_transit.view.RouteEditorPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-editor-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;

        me.tabs = Ext.create('Ext.tab.Panel', {
            cls: 'pt-editor-tabs',
            tabBar: { cls: 'pt-editor-tabbar' },
            items: [
                { title: l('Параметры'), itemId: 'tab-params', items: [me.buildParams()] },
                { title: l('Остановки'), itemId: 'tab-stops', items: [me.buildStopsTab()] },
                { title: l('Трасса'), itemId: 'tab-trace', items: [me.buildTraceTab()] },
                { title: l('Режимы'), itemId: 'tab-modes', items: [me.buildModesTab()] },
                { title: l('ТС'), itemId: 'tab-vehicles', items: [me.buildVehiclesTab()] },
                { title: l('Исполнение'), itemId: 'tab-execution', items: [me.buildExecutionTab()] }
            ]
        });

        me.tabs.on('tabchange', function (tabPanel, tab) {
            var module = me.module;
            if (!module || !module.state.editingRouteId) return;
            if (module.state.drawMode) module.cancelDraw(true);
            // остановки показываем только на вкладке «Остановки», иначе — только трасса
            module.state.showRouteStops = (tab.itemId === 'tab-stops');
            module.drawRouteOnMap(module.state.editingRouteId);
            me.updateTraceInfo();
        });

        me.tbar = [{
            text: l('← К списку'), iconCls: 'fa fa-arrow-left',
            handler: function () { me.module.closeEditor(); }
        }, '->', {
            text: l('Сохранить'), iconCls: 'fa fa-save',
            handler: function () { me.saveCurrentTab(); }
        }];

        me.items = [me.tabs];
        me.callParent(arguments);
    },

    // --- Параметры ---
    buildParams: function () {
        var me = this;
        me.fNumber = Ext.create('Ext.form.field.Text', { fieldLabel: l('Номер'), name: 'number', allowBlank: false });
        me.fName = Ext.create('Ext.form.field.Text', { fieldLabel: l('Наименование'), name: 'name', allowBlank: false });
        me.fTransport = Ext.create('Ext.form.field.ComboBox', {
            fieldLabel: l('Вид транспорта'), name: 'transport',
            store: ['Автобус', 'Троллейбус', 'Трамвай', 'Маршрутка'], value: 'Автобус', editable: false
        });
        me.fStatus = Ext.create('Ext.form.field.ComboBox', {
            fieldLabel: l('Статус'), name: 'status',
            store: [['active', l('Активный')], ['project', l('Проект')], ['archive', l('Архив')]],
            value: 'project', editable: false
        });
        me.fLenF = Ext.create('Ext.form.field.Number', { fieldLabel: l('Протяжённость прямое, км'), name: 'lengthForward', decimalPrecision: 2, value: 0 });
        me.fLenB = Ext.create('Ext.form.field.Number', { fieldLabel: l('Протяжённость обратное, км'), name: 'lengthBackward', decimalPrecision: 2, value: 0 });

        return Ext.create('Ext.form.Panel', {
            border: false, bodyPadding: 12, cls: 'pt-params-form',
            defaults: { anchor: '100%', labelWidth: 220 },
            items: [me.fNumber, me.fName, me.fTransport, me.fStatus, me.fLenF, me.fLenB]
        });
    },

    // --- Остановки маршрута ---
    buildStopsTab: function () {
        var me = this;

        me.routeStopsStore = Ext.create('Ext.data.Store', {
            fields: ['stopId', 'name', 'direction', 'control', 'seq', 'lat', 'lon'],
            data: []
        });

        me.routeStopsGrid = Ext.create('Ext.grid.Panel', {
            store: me.routeStopsStore,
            border: false,
            cls: 'pt-route-stops-grid',
            columns: [
                { text: '#', dataIndex: 'seq', width: 40 },
                { text: l('Остановка'), dataIndex: 'name', flex: 1 },
                {
                    text: l('Направление'), dataIndex: 'direction', width: 110,
                    renderer: function (v) { return v === 'backward' ? l('Обратное') : l('Прямое'); }
                },
                {
                    text: l('Контр.'), dataIndex: 'control', width: 70, align: 'center',
                    renderer: function (v) { return v ? '<i class="fa fa-flag" style="color:#f59e0b"></i>' : ''; }
                }
            ],
            listeners: {
                selectionchange: function (sel, recs) {
                    if (!recs.length) return;
                    var st = me.module.getStop(recs[0].get('stopId'));
                    var map = me.module.getPilotMap();
                    if (st && st.lat && map && map.setMapCenter) map.setMapCenter(st.lat, st.lon, { zoom: 15 });
                }
            }
        });

        me.stopsHintText = Ext.create('Ext.toolbar.TextItem', {
            cls: 'pt-stops-hint-text',
            text: ''
        });

        me.stopsActions = Ext.create('Ext.toolbar.Toolbar', {
            cls: 'pt-stops-actions',
            items: [
                { text: l('Выше'), iconCls: 'fa fa-arrow-up', handler: function () { me.moveSelectedStop(-1); } },
                { text: l('Ниже'), iconCls: 'fa fa-arrow-down', handler: function () { me.moveSelectedStop(1); } },
                {
                    text: l('Направление'), iconCls: 'fa fa-exchange',
                    handler: function () {
                        var sel = me.routeStopsGrid.getSelectionModel().getSelection();
                        if (!sel.length) return;
                        var cur = sel[0].get('direction');
                        me.module.updateRouteStop(me.module.state.editingRouteId, sel[0].get('stopId'),
                            { direction: cur === 'forward' ? 'backward' : 'forward' });
                        me.refreshStopsTab();
                        me.module.drawRouteOnMap(me.module.state.editingRouteId);
                    }
                },
                {
                    text: l('Контрольная'), iconCls: 'fa fa-flag',
                    handler: function () {
                        var sel = me.routeStopsGrid.getSelectionModel().getSelection();
                        if (!sel.length) return;
                        me.module.updateRouteStop(me.module.state.editingRouteId, sel[0].get('stopId'),
                            { control: sel[0].get('control') ? 0 : 1 });
                        me.refreshStopsTab();
                    }
                },
                '->',
                {
                    text: l('Убрать из маршрута'), iconCls: 'fa fa-unlink',
                    handler: function () {
                        var sel = me.routeStopsGrid.getSelectionModel().getSelection();
                        if (!sel.length) return;
                        Ext.each(sel, function (r) {
                            me.module.removeStopFromRoute(me.module.state.editingRouteId, r.get('stopId'));
                        });
                        me.refreshStopsTab();
                        me.module.drawRouteOnMap(me.module.state.editingRouteId);
                    }
                }
            ]
        });

        return Ext.create('Ext.panel.Panel', {
            border: false,
            layout: 'fit',
            cls: 'pt-stops-tab',
            dockedItems: [
                {
                    xtype: 'toolbar', dock: 'top', cls: 'pt-attach-toolbar',
                    items: [
                        {
                            text: l('Добавить из справочника'), iconCls: 'fa fa-list-ul', cls: 'pt-btn-primary',
                            handler: function () { me.openStopPicker(); }
                        },
                        {
                            text: l('Новая остановка'), iconCls: 'fa fa-plus',
                            handler: function () {
                                if (me.module.stopsPanel) me.module.stopsPanel.openStopForm(null, null);
                            }
                        },
                        '->',
                        me.stopsHintText
                    ]
                },
                { xtype: 'panel', dock: 'bottom', border: false, items: [me.stopsActions] }
            ],
            items: [me.routeStopsGrid]
        });
    },

    // Окно выбора остановок из справочника
    openStopPicker: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;

        var used = {};
        Ext.each(route.stops || [], function (rs) { used[String(rs.stopId)] = true; });

        var all = [];
        Ext.each(me.module.db.stops || [], function (s) {
            if (used[String(s.id)]) return;
            all.push({ id: s.id, name: s.name, radius: s.radius, lat: s.lat, lon: s.lon });
        });

        var store = Ext.create('Ext.data.Store', {
            fields: ['id', 'name', 'radius', 'lat', 'lon'],
            data: all
        });

        var win = Ext.create('Ext.window.Window', {
            title: l('Остановки справочника') + ' (' + all.length + ')',
            width: 540, height: 470, modal: true, layout: 'fit', cls: 'pt-stop-picker',
            tbar: [{
                xtype: 'textfield', emptyText: l('Поиск по названию'), flex: 1,
                listeners: {
                    change: function (f, v) {
                        store.clearFilter();
                        if (v) {
                            store.filterBy(function (rec) {
                                return String(rec.get('name')).toLowerCase().indexOf(String(v).toLowerCase()) >= 0;
                            });
                        }
                    }
                }
            }],
            items: [{
                xtype: 'grid', store: store, border: false,
                emptyText: l('Справочник пуст или все остановки уже добавлены в маршрут'),
                columns: [
                    { text: l('Остановка'), dataIndex: 'name', flex: 1 },
                    { text: 'R, ' + l('м'), dataIndex: 'radius', width: 80, align: 'center' }
                ],
                selModel: { selType: 'checkboxmodel' }
            }],
            buttons: [
                {
                    text: l('Добавить в маршрут'), iconCls: 'fa fa-link', cls: 'pt-btn-primary',
                    handler: function () {
                        var grid = win.down('grid');
                        var sel = grid.getSelectionModel().getSelection();
                        if (!sel.length) {
                            Ext.Msg.alert(l('Внимание'), l('Отметьте хотя бы одну остановку'));
                            return;
                        }
                        Ext.each(sel, function (r) {
                            var dir = (route.stops && route.stops.length)
                                ? route.stops[route.stops.length - 1].direction
                                : 'forward';
                            me.module.addStopToRoute(route.id, r.get('id'), dir, 0);
                        });
                        win.close();
                        me.refreshStopsTab();
                        me.module.drawRouteOnMap(route.id);
                    }
                },
                { text: l('Отмена'), handler: function () { win.close(); } }
            ]
        });
        win.show();
    },

    moveSelectedStop: function (delta) {
        var me = this;
        var sel = me.routeStopsGrid.getSelectionModel().getSelection();
        if (!sel.length) return;
        me.module.moveRouteStop(me.module.state.editingRouteId, sel[0].get('stopId'), delta);
        me.refreshStopsTab();
        me.module.drawRouteOnMap(me.module.state.editingRouteId);
    },

    // --- Трасса ---
    buildTraceTab: function () {
        var me = this;

        me.traceInfo = Ext.create('Ext.Component', { cls: 'pt-trace-info', html: '' });

        me.traceHint = Ext.create('Ext.Component', {
            cls: 'pt-trace-hint',
            html: '<div class="pt-trace-hint-inner">' +
                  l('Клик по карте добавляет точку. Точку можно перетащить мышью или удалить кликом. ' +
                    'Двойной клик — завершить и сохранить. Сохранённая трасса рисуется сплошной линией.') +
                  '</div>'
        });

        return Ext.create('Ext.panel.Panel', {
            border: false,
            bodyPadding: 12,
            cls: 'pt-trace-tab',
            items: [me.traceInfo, me.traceHint],
            dockedItems: [
                {
                    xtype: 'toolbar', dock: 'top', cls: 'pt-trace-toolbar',
                    items: [
                        {
                            text: l('Прямое'), iconCls: 'fa fa-arrow-right', cls: 'pt-btn-forward',
                            handler: function () { me.module.startDraw('forward'); me.updateTraceInfo(); }
                        },
                        {
                            text: l('Обратное'), iconCls: 'fa fa-arrow-left', cls: 'pt-btn-backward',
                            handler: function () { me.module.startDraw('backward'); me.updateTraceInfo(); }
                        },
                        '-',
                        {
                            text: l('Удалить точку'), iconCls: 'fa fa-undo',
                            handler: function () { me.module.undoLastPoint(); }
                        },
                        {
                            text: l('Завершить'), iconCls: 'fa fa-check', cls: 'pt-btn-primary',
                            handler: function () { me.module.finishDraw(); }
                        },
                        '->',
                        {
                            text: l('Очистить всё'), iconCls: 'fa fa-eraser',
                            handler: function () {
                                var route = me.module.getRoute(me.module.state.editingRouteId);
                                if (!route) return;
                                Ext.Msg.confirm(l('Очистка трассы'),
                                    l('Удалить оба направления трассы этого маршрута?'), function (btn) {
                                        if (btn !== 'yes') return;
                                        route.points = { forward: [], backward: [] };
                                        route.lengthForward = 0;
                                        route.lengthBackward = 0;
                                        me.module.saveDb();
                                        me.module.drawRouteOnMap(route.id);
                                        me.refreshAll();
                                    });
                            }
                        }
                    ]
                }
            ]
        });
    },

    updateTraceInfo: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;
        var f = ((route.points || {}).forward || []).length;
        var b = ((route.points || {}).backward || []).length;
        var draft = '';
        if (me.module.state.drawMode && me.module.state.drawMode !== 'stop') {
            draft = '<div class="pt-trace-draft">' +
                l('Идёт рисование') + ': ' +
                (me.module.state.drawMode === 'forward' ? l('прямое') : l('обратное')) +
                ' · ' + l('точек') + ': ' + me.module.state.drawPoints.length +
                ' · ' + l('длина') + ': ' +
                (Math.round(me.module.polylineLength(me.module.state.drawPoints) * 10) / 10) + ' ' + l('км') +
                '</div>';
        }
        me.traceInfo.update(
            '<div class="pt-trace-box">' +
                '<div class="pt-trace-row"><span class="pt-trace-dot pt-dot-forward"></span>' +
                    l('Прямое') + ': <b>' + f + '</b> ' + l('точек') + ', <b>' +
                    (route.lengthForward || 0) + '</b> ' + l('км') + '</div>' +
                '<div class="pt-trace-row"><span class="pt-trace-dot pt-dot-backward"></span>' +
                    l('Обратное') + ': <b>' + b + '</b> ' + l('точек') + ', <b>' +
                    (route.lengthBackward || 0) + '</b> ' + l('км') + '</div>' +
                draft +
            '</div>'
        );
    },

    // --- Режимы ---
    buildModesTab: function () {
        var me = this;
        me.modesStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'daysText', 'dateFrom', 'dateTo', 'trips', 'status'], data: []
        });
        me.modesGrid = Ext.create('Ext.grid.Panel', {
            store: me.modesStore, border: false, cls: 'pt-modes-grid',
            columns: [
                { text: l('Дни'), dataIndex: 'daysText', flex: 1 },
                { text: l('С'), dataIndex: 'dateFrom', width: 90 },
                { text: l('По'), dataIndex: 'dateTo', width: 90 },
                { text: l('Рейсов'), dataIndex: 'trips', width: 70, align: 'center' },
                {
                    text: l('Статус'), dataIndex: 'status', width: 90,
                    renderer: function (v) { return v === 'active' ? l('Активный') : l('Проект'); }
                }
            ]
        });
        return Ext.create('Ext.panel.Panel', {
            border: false, layout: 'fit', cls: 'pt-modes-tab',
            tbar: [
                { text: l('Добавить режим'), iconCls: 'fa fa-plus', handler: function () { me.openModeForm(null); } },
                {
                    text: l('Изменить'), iconCls: 'fa fa-pen',
                    handler: function () {
                        var sel = me.modesGrid.getSelectionModel().getSelection();
                        if (sel.length) me.openModeForm(sel[0]);
                    }
                },
                '->',
                {
                    text: l('Удалить'), iconCls: 'fa fa-trash',
                    handler: function () {
                        var sel = me.modesGrid.getSelectionModel().getSelection();
                        if (sel.length) { me.module.deleteMode(me.module.state.editingRouteId, sel[0].get('id')); me.refreshModesTab(); }
                    }
                }
            ],
            items: [me.modesGrid]
        });
    },

    // --- ТС ---
    buildVehiclesTab: function () {
        var me = this;
        me.routeVehiclesStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'number', 'online'], data: []
        });
        me.routeVehiclesGrid = Ext.create('Ext.grid.Panel', {
            store: me.routeVehiclesStore, border: false, cls: 'pt-vehicles-grid',
            columns: [
                { text: l('Госномер'), dataIndex: 'number', flex: 1 },
                {
                    text: l('На связи'), dataIndex: 'online', width: 100, align: 'center',
                    renderer: function (v) { return v ? '<span style="color:#16a34a">●</span>' : '<span style="color:#dc2626">●</span>'; }
                }
            ]
        });
        return Ext.create('Ext.panel.Panel', {
            border: false, layout: 'fit', cls: 'pt-vehicles-tab',
            tbar: [
                { text: l('Добавить ТС'), iconCls: 'fa fa-plus', handler: function () { me.openVehiclePicker(); } },
                '->',
                {
                    text: l('Убрать'), iconCls: 'fa fa-minus',
                    handler: function () {
                        var sel = me.routeVehiclesGrid.getSelectionModel().getSelection();
                        if (!sel.length) return;
                        Ext.each(sel, function (r) { me.module.unbindVehicleFromRoute(me.module.state.editingRouteId, r.get('id')); });
                        me.refreshVehiclesTab();
                    }
                }
            ],
            items: [me.routeVehiclesGrid]
        });
    },

    // --- Исполнение ---
    buildExecutionTab: function () {
        var me = this;
        me.execStore = Ext.create('Ext.data.Store', {
            fields: ['date', 'plan', 'fact', 'percent'], data: []
        });
        me.execSummary = Ext.create('Ext.form.field.Display', { value: '' });

        me.execGrid = Ext.create('Ext.grid.Panel', {
            store: me.execStore, border: false, cls: 'pt-exec-grid',
            columns: [
                { text: l('Дата'), dataIndex: 'date', width: 100 },
                { text: l('План'), dataIndex: 'plan', width: 70, align: 'center' },
                {
                    text: l('Факт'), dataIndex: 'fact', width: 80, align: 'center',
                    editor: { xtype: 'numberfield', minValue: 0 },
                    renderer: function (v, meta, rec) {
                        var p = rec.get('plan');
                        var cls = !p ? '' : (v >= p ? 'pt-fact-good' : (v > 0 ? 'pt-fact-mid' : 'pt-fact-bad'));
                        return '<span class="' + cls + '">' + v + '</span>';
                    }
                },
                {
                    text: l('%'), dataIndex: 'percent', width: 60, align: 'center',
                    renderer: function (v, meta, rec) {
                        if (!rec.get('plan')) return '—';
                        var cls = v >= 90 ? 'pt-plan-good' : (v >= 50 ? 'pt-plan-mid' : 'pt-plan-bad');
                        return '<span class="pt-plan-pct ' + cls + '">' + v + '%</span>';
                    }
                }
            ],
            plugins: [{
                ptype: 'cellediting', clicksToEdit: 1,
                listeners: {
                    edit: function (editor, ctx) {
                        me.module.setFact(me.module.state.editingRouteId, ctx.record.get('date'), ctx.value);
                        me.refreshExecutionTab();
                        me.module.refreshDocks();
                    }
                }
            }]
        });

        return Ext.create('Ext.panel.Panel', {
            border: false, layout: 'fit', cls: 'pt-execution-tab',
            tbar: [
                { xtype: 'tbtext', text: l('Факт можно ввести вручную — двойной клик по ячейке') },
                '->',
                { text: l('Обновить'), iconCls: 'fa fa-rotate', handler: function () { me.refreshExecutionTab(); } }
            ],
            items: [me.execGrid],
            bbar: [me.execSummary]
        });
    },

    saveCurrentTab: function () {
        var me = this;
        var routeId = me.module.state.editingRouteId;
        if (!routeId) return;
        me.module.updateRoute(routeId, {
            number: me.fNumber.getValue(),
            name: me.fName.getValue(),
            transport: me.fTransport.getValue(),
            status: me.fStatus.getValue(),
            lengthForward: me.fLenF.getValue(),
            lengthBackward: me.fLenB.getValue()
        });
        Ext.toast({ html: l('Маршрут сохранён'), align: 't', timeout: 2000 });
        me.module.refreshRoutesGrid();
        me.module.refreshDocks();
    },

    refreshAll: function () {
        var me = this;
        var routeId = me.module.state.editingRouteId;
        var route = me.module.getRoute(routeId);
        if (!route) return;
        me.fNumber.setValue(route.number || '');
        me.fName.setValue(route.name || '');
        me.fTransport.setValue(route.transport || 'Автобус');
        me.fStatus.setValue(route.status || 'project');
        me.fLenF.setValue(route.lengthForward || 0);
        me.fLenB.setValue(route.lengthBackward || 0);
        me.refreshStopsTab();
        me.refreshModesTab();
        me.refreshVehiclesTab();
        me.refreshExecutionTab();
        me.updateTraceInfo();
    },

    refreshStopsTab: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;
        var rows = [];
        Ext.each(route.stops || [], function (rs, i) {
            var stop = me.module.getStop(rs.stopId);
            rows.push({
                stopId: rs.stopId,
                name: stop ? stop.name : ('ID ' + rs.stopId),
                direction: rs.direction,
                control: rs.control ? 1 : 0,
                seq: i + 1,
                lat: stop ? stop.lat : 0,
                lon: stop ? stop.lon : 0
            });
        });
        me.routeStopsStore.loadData(rows);

        var used = {};
        var available = [];
        Ext.each(rows, function (r) { used[String(r.stopId)] = true; });
        Ext.each(me.module.db.stops || [], function (s) {
            if (!used[String(s.id)]) available.push({ id: s.id, name: s.name });
        });

        if (me.stopsHintText) {
            var hint;
            if (!(me.module.db.stops || []).length) {
                hint = l('Справочник пуст');
            } else if (!available.length) {
                hint = l('Все остановки уже в маршруте');
            } else {
                hint = l('Доступно') + ': ' + available.length;
            }
            me.stopsHintText.setText(hint);
        }
    },

    refreshModesTab: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;
        var names = { 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб', 7: 'Вс' };
        var rows = [];
        Ext.each(route.modes || [], function (m) {
            rows.push({
                id: m.id,
                daysText: (m.days || []).map(function (d) { return names[d] || d; }).join(', '),
                dateFrom: m.dateFrom || '—',
                dateTo: m.dateTo || '—',
                trips: m.trips || 0,
                status: m.status
            });
        });
        me.modesStore.loadData(rows);
    },

    refreshVehiclesTab: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;
        var rows = [];
        Ext.each(route.vehicles || [], function (v) {
            var pilot = me.module.findPilotVehicle(v.id);
            rows.push({ id: v.id, number: v.number, online: pilot ? pilot.online : false });
        });
        me.routeVehiclesStore.loadData(rows);
    },

    refreshExecutionTab: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;
        var today = new Date();
        var from = new Date(today.getTime() - 6 * 86400000);
        var summary = me.module.buildPlanSummary(route, from, today);
        me.execStore.loadData(summary.rows);
        me.execSummary.setValue(
            l('План') + ': ' + summary.plan + ' ' + l('рейсов') + ' · ' +
            l('Факт') + ': ' + summary.fact + ' · ' +
            l('Исполнение') + ': ' + summary.percent + '%'
        );
    },

    openModeForm: function (record) {
        var me = this;
        var isEdit = !!record;
        var days = [1, 2, 3, 4, 5];
        if (isEdit) {
            var route = me.module.getRoute(me.module.state.editingRouteId);
            Ext.each(route.modes || [], function (m) { if (String(m.id) === String(record.get('id'))) days = m.days || days; });
        }
        var dayBoxes = {};
        var dayItems = [];
        Ext.each([[1, 'Пн'], [2, 'Вт'], [3, 'Ср'], [4, 'Чт'], [5, 'Пт'], [6, 'Сб'], [7, 'Вс']], function (d) {
            dayBoxes[d[0]] = Ext.create('Ext.form.field.Checkbox', {
                boxLabel: l(d[1]), inputValue: d[0], checked: Ext.Array.contains(days, d[0])
            });
            dayItems.push(dayBoxes[d[0]]);
        });

        var win = Ext.create('Ext.window.Window', {
            title: isEdit ? l('Режим работы') : l('Новый режим работы'),
            width: 420, modal: true, layout: 'fit', cls: 'pt-mode-window',
            items: [{
                xtype: 'form', bodyPadding: 12,
                defaults: { anchor: '100%', labelWidth: 150 },
                items: [
                    { xtype: 'container', layout: 'hbox', margin: '0 0 8 0', items: dayItems },
                    { xtype: 'datefield', fieldLabel: l('Действует с'), name: 'dateFrom', format: 'Y-m-d', value: isEdit ? record.get('dateFrom') : null },
                    { xtype: 'datefield', fieldLabel: l('Действует по'), name: 'dateTo', format: 'Y-m-d', value: isEdit ? record.get('dateTo') : null },
                    {
                        xtype: 'numberfield', fieldLabel: l('Рейсов в день'), name: 'trips', minValue: 0,
                        value: isEdit ? record.get('trips') : 0
                    },
                    {
                        xtype: 'combo', fieldLabel: l('Статус'), name: 'status',
                        store: [['active', l('Активный')], ['project', l('Проект')]],
                        value: isEdit ? record.get('status') : 'project', editable: false
                    }
                ]
            }],
            buttons: [
                {
                    text: l('Сохранить'), cls: 'pt-btn-primary',
                    handler: function () {
                        var vals = win.down('form').getValues();
                        var selected = [];
                        Ext.each(dayItems, function (cb) { if (cb.getValue()) selected.push(parseInt(cb.inputValue, 10)); });
                        var payload = {
                            days: selected.length ? selected : [1, 2, 3, 4, 5],
                            dateFrom: vals.dateFrom || '',
                            dateTo: vals.dateTo || '',
                            trips: parseInt(vals.trips, 10) || 0,
                            status: vals.status || 'project'
                        };
                        if (isEdit) me.module.updateMode(me.module.state.editingRouteId, record.get('id'), payload);
                        else me.module.addMode(me.module.state.editingRouteId, payload);
                        win.close();
                        me.refreshModesTab();
                        me.refreshExecutionTab();
                        me.module.refreshDocks();
                    }
                },
                { text: l('Отмена'), handler: function () { win.close(); } }
            ]
        });
        win.show();
    },

    openVehiclePicker: function () {
        var me = this;
        var route = me.module.getRoute(me.module.state.editingRouteId);
        if (!route) return;

        var store = Ext.create('Ext.data.Store', {
            fields: ['id', 'number', 'group', 'online'],
            data: (me.module.state.pilotVehicles || []).filter(function (v) {
                return !(route.vehicles || []).some(function (b) { return String(b.id) === String(v.id); });
            })
        });

        var win = Ext.create('Ext.window.Window', {
            title: l('Добавить ТС на маршрут'),
            width: 620, height: 480, modal: true, layout: 'border', cls: 'pt-vehicle-dialog',
            items: [{
                region: 'center', layout: 'fit',
                tbar: [
                    { xtype: 'tbtext', text: l('Объекты клиента') + ': ' + (me.module.state.pilotVehicles || []).length +
                        ' · ' + (me.module.state.vehiclesSource || '—') }
                ],
                items: [{
                    xtype: 'grid', store: store, border: false,
                    emptyText: l('Объекты не загрузились. Обновите вкладку «ТС» ещё раз.'),
                    columns: [
                        {
                            text: l('Госномер'), dataIndex: 'number', flex: 1,
                            renderer: function (v, m, r) {
                                return v + (r.get('online') ? ' <span style="color:#16a34a">●</span>' : ' <span style="color:#dc2626">●</span>');
                            }
                        },
                        { text: l('Группа'), dataIndex: 'group', width: 200 }
                    ],
                    selModel: { selType: 'checkboxmodel' }
                }]
            }],
            buttons: [
                {
                    text: l('Добавить'), cls: 'pt-btn-primary',
                    handler: function () {
                        var grid = win.down('grid');
                        var sel = grid.getSelectionModel().getSelection();
                        Ext.each(sel, function (r) {
                            me.module.bindVehicleToRoute(route.id, { id: r.get('id'), number: r.get('number') });
                        });
                        win.close();
                        me.refreshVehiclesTab();
                    }
                },
                { text: l('Отмена'), handler: function () { win.close(); } }
            ]
        });
        win.show();
    }
});

// ============================================================================
// VIEW: Справочник остановочных пунктов
// ============================================================================
Ext.define('Store.passenger_transit.view.StopsPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-stops-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;

        me.store = Ext.create('Ext.data.Store', {
            fields: ['id', 'name', 'lat', 'lon', 'radius'], data: []
        });

        me.grid = Ext.create('Ext.grid.Panel', {
            store: me.store, border: false, cls: 'pt-stops-grid',
            columns: [
                { text: l('Остановочный пункт'), dataIndex: 'name', flex: 1 },
                {
                    text: l('Координаты'), dataIndex: 'lat', width: 140,
                    renderer: function (v, m, r) {
                        return v ? (Number(v).toFixed(5) + ', ' + Number(r.get('lon')).toFixed(5)) : '—';
                    }
                },
                { text: l('Радиус, м'), dataIndex: 'radius', width: 90, align: 'center' }
            ],
            listeners: {
                itemdblclick: function (grid, rec) { me.openStopForm(rec.get('id')); },
                selectionchange: function (sel, recs) {
                    if (!recs.length) return;
                    var map = me.module.getPilotMap();
                    var st = me.module.getStop(recs[0].get('id'));
                    if (map && st && st.lat && map.setMapCenter) map.setMapCenter(st.lat, st.lon, { zoom: 15 });
                }
            }
        });

        me.tbar = [
            { text: l('Добавить'), iconCls: 'fa fa-plus', handler: function () { me.openStopForm(null); } },
            {
                text: l('Указать на карте'), iconCls: 'fa fa-map-pin',
                handler: function () { me.module.startDraw('stop'); }
            },
            '->',
            {
                text: l('Удалить'), iconCls: 'fa fa-trash',
                handler: function () {
                    var sel = me.grid.getSelectionModel().getSelection();
                    if (!sel.length) return;
                    Ext.Msg.confirm(l('Удаление'), l('Удалить остановочный пункт?'), function (btn) {
                        if (btn === 'yes') {
                            me.module.deleteStop(sel[0].get('id'));
                            me.refreshGrid();
                            me.module.saveDb();
                        }
                    });
                }
            }
        ];

        me.items = [me.grid];
        me.callParent(arguments);
    },

    refreshGrid: function () {
        var me = this;
        var rows = [];
        Ext.each(me.module.db.stops || [], function (s) {
            rows.push({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, radius: s.radius });
        });
        me.store.loadData(rows);
    },

    openStopForm: function (stopId, preset) {
        var me = this;
        var stop = stopId ? me.module.getStop(stopId) : null;
        var latVal = stop ? stop.lat : (preset && preset.lat != null ? preset.lat : null);
        var lonVal = stop ? stop.lon : (preset && preset.lon != null ? preset.lon : null);
        var radiusVal = stop ? stop.radius : 100;

        var radiusField = Ext.create('Ext.form.field.Number', {
            fieldLabel: l('Радиус геозоны, м'), name: 'radius',
            minValue: 50, maxValue: 300, value: radiusVal,
            listeners: {
                change: function (f, v) { me.module.updateStopPreviewRadius(v); }
            }
        });

        var win = Ext.create('Ext.window.Window', {
            title: stop ? l('Остановочный пункт') : l('Новый остановочный пункт'),
            width: 460, modal: true, layout: 'fit', cls: 'pt-stop-window',
            items: [{
                xtype: 'form', bodyPadding: 12, cls: 'pt-stop-form',
                defaults: { anchor: '100%', labelWidth: 170 },
                items: [
                    { xtype: 'textfield', fieldLabel: l('Наименование'), name: 'name', allowBlank: false, value: stop ? stop.name : '' },
                    { xtype: 'textfield', fieldLabel: l('Описание'), name: 'desc', value: stop ? stop.desc : '' },
                    {
                        xtype: 'numberfield', fieldLabel: l('Широта'), name: 'lat', decimalPrecision: 7,
                        value: latVal
                    },
                    {
                        xtype: 'numberfield', fieldLabel: l('Долгота'), name: 'lon', decimalPrecision: 7,
                        value: lonVal
                    },
                    radiusField,
                    { xtype: 'textfield', fieldLabel: l('Мин. время стоянки'), name: 'minStop', value: stop ? stop.minStop : '' },
                    { xtype: 'textfield', fieldLabel: l('Макс. время стоянки'), name: 'maxStop', value: stop ? stop.maxStop : '' }
                ]
            }],
            buttons: [
                {
                    text: l('Сохранить'), cls: 'pt-btn-primary',
                    handler: function () {
                        var vals = win.down('form').getValues();
                        if (!vals.name) { Ext.Msg.alert(l('Ошибка'), l('Укажите наименование')); return; }
                        if (stop) me.module.updateStop(stop.id, vals);
                        else me.module.addStop(vals);
                        me.module.hideStopPreview();
                        win.close();
                        me.refreshGrid();
                        me.module.refreshDocks();
                        if (me.module.state.isTabActive) me.module.drawCatalogStops();
                    }
                },
                {
                    text: l('Удалить'), hidden: !stop,
                    handler: function () {
                        Ext.Msg.confirm(l('Удаление'), l('Удалить остановочный пункт?'), function (btn) {
                            if (btn === 'yes') {
                                me.module.deleteStop(stop.id);
                                win.close();
                                me.refreshGrid();
                            }
                        });
                    }
                },
                { text: l('Отмена'), handler: function () { win.close(); } }
            ]
        });

        win.on('close', function () {
            me.module.hideStopPreview();
        });

        // точка и окружность радиуса на карте сразу, ещё до сохранения
        if (latVal && lonVal) {
            me.module.showStopPreview(latVal, lonVal, radiusVal);
        }

        win.show();
        win.down('form').getForm().findField('name').focus();
    }
});


// ============================================================================
// VIEW: План и исполнение
// ============================================================================
Ext.define('Store.passenger_transit.view.PlanPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-plan-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;

        me.routeCombo = Ext.create('Ext.form.field.ComboBox', {
            fieldLabel: l('Маршрут'), labelWidth: 90, flex: 1,
            displayField: 'label', valueField: 'id', editable: false,
            store: Ext.create('Ext.data.Store', { fields: ['id', 'label'], data: [] }),
            listeners: {
                change: function (combo, val) { me.loadRoute(val); }
            }
        });

        me.summaryEl = Ext.create('Ext.Component', {
            cls: 'pt-plan-summary', html: ''
        });

        me.store = Ext.create('Ext.data.Store', {
            fields: ['date', 'plan', 'fact', 'percent'], data: []
        });

        me.grid = Ext.create('Ext.grid.Panel', {
            store: me.store, border: false, cls: 'pt-plan-grid',
            columns: [
                { text: l('Дата'), dataIndex: 'date', width: 100 },
                { text: l('План'), dataIndex: 'plan', width: 70, align: 'center' },
                {
                    text: l('Факт'), dataIndex: 'fact', width: 80, align: 'center',
                    editor: { xtype: 'numberfield', minValue: 0 }
                },
                {
                    text: l('Исполнение'), dataIndex: 'percent', flex: 1,
                    renderer: function (v, meta, rec) {
                        if (!rec.get('plan')) return '<span class="pt-muted">нет плана</span>';
                        var cls = v >= 90 ? 'pt-plan-good' : (v >= 50 ? 'pt-plan-mid' : 'pt-plan-bad');
                        return '<div class="pt-plan-bar"><div class="pt-plan-bar-fill ' + cls + '" style="width:' +
                            Math.min(100, v) + '%"></div><span>' + v + '%</span></div>';
                    }
                }
            ],
            plugins: [{
                ptype: 'cellediting', clicksToEdit: 1,
                listeners: {
                    edit: function (editor, ctx) {
                        me.module.setFact(me.routeCombo.getValue(), ctx.record.get('date'), ctx.value);
                        me.refresh();
                        me.module.refreshDocks();
                    }
                }
            }]
        });

        me.tbar = [me.routeCombo, {
            text: l('Обновить'), iconCls: 'fa fa-rotate',
            handler: function () { me.refresh(); }
        }];

        me.items = [Ext.create('Ext.panel.Panel', {
            border: false, layout: 'fit',
            dockedItems: [{ xtype: 'container', dock: 'top', cls: 'pt-plan-head', padding: 10, items: [me.summaryEl] }],
            items: [me.grid]
        })];

        me.callParent(arguments);
    },

    refresh: function () {
        var me = this;
        var store = me.routeCombo.getStore();
        var rows = [];
        Ext.each(me.module.db.routes || [], function (r) {
            rows.push({ id: r.id, label: (r.number ? r.number + ' — ' : '') + (r.name || '') });
        });
        store.loadData(rows);
        if (!store.getCount()) {
            me.summaryEl.setHtml('<div class="pt-muted">' + l('Маршрутов пока нет') + '</div>');
            me.store.loadData([]);
            return;
        }
        if (!store.findRecord('id', me.routeCombo.getValue())) {
            me.routeCombo.setValue(store.getAt(0).get('id'));
        } else {
            me.loadRoute(me.routeCombo.getValue());
        }
    },

    loadRoute: function (routeId) {
        var me = this;
        var route = me.module.getRoute(routeId);
        if (!route) return;
        me.module.state.selectedRouteId = routeId;
        var today = new Date();
        var from = new Date(today.getTime() - 6 * 86400000);
        var summary = me.module.buildPlanSummary(route, from, today);
        me.store.loadData(summary.rows);
        me.summaryEl.setHtml(
            '<div class="pt-plan-kpi">' +
            '<div class="pt-plan-kpi-item"><span>' + l('План') + '</span><b>' + summary.plan + '</b></div>' +
            '<div class="pt-plan-kpi-item"><span>' + l('Факт') + '</span><b>' + summary.fact + '</b></div>' +
            '<div class="pt-plan-kpi-item pt-plan-kpi-pct"><span>' + l('Исполнение') + '</span><b>' +
            (summary.plan ? summary.percent : 0) + '%</b></div>' +
            '</div>'
        );
        me.module.refreshDocks();
    }
});


// ============================================================================
// VIEW: Мнемосхема (правая док-панель)
// ============================================================================
Ext.define('Store.passenger_transit.view.MemoPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-memo-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;

        me.body = Ext.create('Ext.Component', { cls: 'pt-memo-body', html: '<div class="pt-memo-empty">' + l('Маршрут не выбран') + '</div>' });

        me.tbar = [
            {
                text: l('Прямое'), iconCls: 'fa fa-arrow-right', enableToggle: true, pressed: true,
                handler: function (btn) { me.direction = 'forward'; me.renderRoute(me.currentRoute); }
            },
            {
                text: l('Обратное'), iconCls: 'fa fa-arrow-left', enableToggle: true,
                toggleGroup: 'pt-memo-dir',
                handler: function (btn) { me.direction = 'backward'; me.renderRoute(me.currentRoute); }
            }
        ];

        me.items = [me.body];
        me.callParent(arguments);
    },

    renderRoute: function (route) {
        var me = this;
        me.currentRoute = route;
        if (!route) {
            me.body.update('<div class="pt-memo-empty">' + l('Маршрут не выбран') + '</div>');
            return;
        }
        var dir = me.direction || 'forward';
        var stops = (route.stops || []).filter(function (rs) { return (rs.direction || 'forward') === dir; });
        if (!stops.length) {
            me.body.update('<div class="pt-memo-empty">' + l('Для этого направления остановки не заданы') + '</div>');
            return;
        }
        var html = '<div class="pt-memo-route">' +
            '<div class="pt-memo-header">' + Ext.String.htmlEncode((route.number ? route.number + ' — ' : '') + (route.name || '')) + '</div>' +
            '<div class="pt-memo-stops">';
        Ext.each(stops, function (rs, i) {
            var stop = me.module.getStop(rs.stopId);
            html += '<div class="pt-memo-stop' + (rs.control ? ' pt-memo-stop-control' : '') + '">' +
                '<div class="pt-memo-stop-number">' + (i + 1) + '</div>' +
                '<div class="pt-memo-stop-name">' + Ext.String.htmlEncode(stop ? stop.name : ('ID ' + rs.stopId)) + '</div>' +
                (rs.control ? '<i class="fa fa-flag pt-memo-flag"></i>' : '') +
                '</div>';
        });
        html += '</div></div>';
        me.body.update(html);
    }
});


// ============================================================================
// VIEW: График план/факт (нижняя док-панель)
// ============================================================================
Ext.define('Store.passenger_transit.view.ChartPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-chart-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;
        me.items = [{
            xtype: 'component', itemId: 'chartHost', cls: 'pt-chart-host',
            html: '<div id="pt-plan-chart" style="width:100%;height:100%"></div>'
        }];
        me.callParent(arguments);
    },

    renderPlan: function (route) {
        var me = this;
        var host = document.getElementById('pt-plan-chart');
        if (!host) return;
        if (!route) {
            host.innerHTML = '<div class="pt-chart-empty">' + l('Выберите маршрут') + '</div>';
            return;
        }
        if (!window.Highcharts) {
            host.innerHTML = '<div class="pt-chart-empty">Highcharts ' + l('недоступен') + '</div>';
            return;
        }
        var today = new Date();
        var from = new Date(today.getTime() - 6 * 86400000);
        var summary = me.module.buildPlanSummary(route, from, today);
        var cats = summary.rows.map(function (r) { return r.date.slice(5); });
        var plan = summary.rows.map(function (r) { return r.plan; });
        var fact = summary.rows.map(function (r) { return r.fact; });

        if (me.chart) me.chart.destroy();
        me.chart = Highcharts.chart(host, {
            chart: { type: 'column', backgroundColor: 'transparent', height: 170, marginTop: 24 },
            title: {
                text: (route.number ? '№' + route.number + ' · ' : '') + l('исполнение') + ': ' +
                      (summary.plan ? summary.percent : 0) + '%',
                align: 'left', style: { fontSize: '13px', fontWeight: '600' }
            },
            xAxis: { categories: cats, lineWidth: 0, tickLength: 0 },
            yAxis: { title: { text: null }, min: 0, gridLineColor: '#e2e8f0' },
            legend: { enabled: true, align: 'right', verticalAlign: 'top' },
            credits: { enabled: false },
            plotOptions: { column: { borderWidth: 0, borderRadius: 3 } },
            series: [
                { name: l('План'), data: plan, color: '#93c5fd' },
                { name: l('Факт'), data: fact, color: '#2563eb' }
            ]
        });
    }
});

// ============================================================================
// VIEW: AI Учёт — BLE-метки на конечных
// ============================================================================
Ext.define('Store.passenger_transit.view.BlePanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-ble-panel',

    initComponent: function () {
        var me = this;
        me.module = me.module || me.initialConfig.module;

        // --- вкладка «Маршруты BLE» ---
        me.routesStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'number', 'name', 't1name', 't1tag', 't2name', 't2tag'],
            data: []
        });

        me.routesGrid = Ext.create('Ext.grid.Panel', {
            store: me.routesStore,
            border: false,
            cls: 'pt-ble-routes-grid',
            columns: [
                { text: l('№'), dataIndex: 'number', width: 60 },
                {
                    text: l('Конечная 1'), dataIndex: 't1name', flex: 1,
                    renderer: function (v, m, r) {
                        return Ext.String.htmlEncode(v || '') +
                            (r.get('t1tag') ? ' <span class="pt-ble-tag">' + Ext.String.htmlEncode(r.get('t1tag')) + '</span>' : '');
                    }
                },
                {
                    text: l('Конечная 2'), dataIndex: 't2name', flex: 1,
                    renderer: function (v, m, r) {
                        return Ext.String.htmlEncode(v || '') +
                            (r.get('t2tag') ? ' <span class="pt-ble-tag">' + Ext.String.htmlEncode(r.get('t2tag')) + '</span>' : '');
                    }
                }
            ],
            listeners: {
                itemdblclick: function (grid, rec) { me.openRouteForm(rec); }
            }
        });

        me.routesTab = Ext.create('Ext.panel.Panel', {
            layout: 'fit', border: false, title: l('Маршруты'),
            tbar: [
                { text: l('Добавить маршрут'), iconCls: 'fa fa-plus', cls: 'pt-btn-primary', handler: function () { me.openRouteForm(null); } },
                { text: l('Изменить'), iconCls: 'fa fa-pen', handler: function () { var s = me.routesGrid.getSelectionModel().getSelection(); if (s.length) me.openRouteForm(s[0]); } },
                '->',
                {
                    text: l('Удалить'), iconCls: 'fa fa-trash',
                    handler: function () {
                        var s = me.routesGrid.getSelectionModel().getSelection();
                        if (!s.length) return;
                        Ext.Msg.confirm(l('Удаление'), l('Удалить маршрут из справочника BLE?'), function (btn) {
                            if (btn === 'yes') { me.module.deleteBleRoute(s[0].get('id')); me.refreshRoutes(); }
                        });
                    }
                }
            ],
            items: [me.routesGrid]
        });

        // --- вкладка «Отчёт» ---
        me.dateField = Ext.create('Ext.form.field.Date', {
            fieldLabel: l('Дата'), labelWidth: 50, format: 'Y-m-d', flex: 1,
            value: new Date(new Date().getTime() - 86400000)
        });

        me.progressText = Ext.create('Ext.toolbar.TextItem', { text: '' });

        me.summaryStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'route', 'terminals', 'buses', 'trips'], data: []
        });

        me.summaryGrid = Ext.create('Ext.grid.Panel', {
            store: me.summaryStore,
            border: false,
            cls: 'pt-ble-summary-grid',
            columns: [
                {
                    text: l('Маршрут'), dataIndex: 'route', width: 110,
                    renderer: function (v) {
                        return '<a href="#" class="pt-ble-link" onclick="return false;">' + Ext.String.htmlEncode(v) + '</a>';
                    }
                },
                { text: l('Конечные'), dataIndex: 'terminals', flex: 1 },
                { text: l('Бортов'), dataIndex: 'buses', width: 70, align: 'center' },
                { text: l('Рейсов'), dataIndex: 'trips', width: 70, align: 'center' }
            ],
            listeners: {
                cellclick: function (grid, td, cellIndex, rec, tr, rowIndex, e) {
                    if (cellIndex === 0) me.openDetails(rec.get('id'));
                },
                itemdblclick: function (grid, rec) { me.openDetails(rec.get('id')); }
            }
        });

        me.vehCountText = Ext.create('Ext.toolbar.TextItem', {
            cls: 'pt-veh-count', text: ''
        });

        me.reportTab = Ext.create('Ext.panel.Panel', {
            layout: 'fit', border: false, title: l('Отчёт'),
            tbar: [
                me.dateField,
                {
                    text: l('Рассчитать'), iconCls: 'fa fa-calculator', cls: 'pt-btn-primary',
                    handler: function () { me.compute(); }
                },
                {
                    text: l('Проверить источник'), iconCls: 'fa fa-stethoscope',
                    handler: function () { me.showProbe(); }
                },
                {
                    text: l('Отчёты PILOT'), iconCls: 'fa fa-table-list',
                    handler: function () { me.openReportsBrowser(); }
                },
                {
                    text: l('Обновить объекты'), iconCls: 'fa fa-rotate',
                    handler: function () { me.refreshVehicles(); }
                },
                me.vehCountText,
                '->',
                me.progressText,
                { xtype: 'tbtext', cls: 'pt-version', text: 'v' + (me.module.version || '') }
            ],
            items: [me.summaryGrid]
        });

        me.detailRouteCombo = Ext.create('Ext.form.field.ComboBox', {
            fieldLabel: l('Маршрут'), labelWidth: 60, flex: 1, editable: false,
            displayField: 'label', valueField: 'id',
            store: Ext.create('Ext.data.Store', { fields: ['id', 'label'], data: [] }),
            listeners: { change: function () { me.renderLegs(); } }
        });

        me.detailStore = Ext.create('Ext.data.Store', {
            fields: ['bus', 'from', 'to', 'dep', 'arr', 'minutes'], data: []
        });

        me.detailGrid = Ext.create('Ext.grid.Panel', {
            store: me.detailStore, border: false, cls: 'pt-legs-grid',
            columns: [
                { text: l('Гос. номер'), dataIndex: 'bus', width: 110 },
                { text: l('Откуда'), dataIndex: 'from', flex: 1 },
                { text: l('Куда'), dataIndex: 'to', flex: 1 },
                { text: l('Отправление'), dataIndex: 'dep', width: 95, align: 'center' },
                { text: l('Прибытие'), dataIndex: 'arr', width: 90, align: 'center' },
                { text: l('В пути, мин'), dataIndex: 'minutes', width: 100, align: 'center' }
            ]
        });

        me.detailsTab = Ext.create('Ext.panel.Panel', {
            layout: 'fit', border: false, title: l('Детали'),
            tbar: [
                me.detailRouteCombo,
                { text: l('Обновить'), iconCls: 'fa fa-rotate', handler: function () { me.renderLegs(); } }
            ],
            items: [me.detailGrid]
        });

        me.tabs = Ext.create('Ext.tab.Panel', {
            border: false,
            items: [me.routesTab, me.reportTab, me.detailsTab]
        });

        me.items = [me.tabs];
        me.callParent(arguments);
    },

    refresh: function () {
        var me = this;
        me.refreshRoutes();
        me.updateVehicleCount();
        // объекты могли не загрузиться при старте — пробуем ещё раз при открытии раздела
        if (!(me.module.state.pilotVehicles || []).length) me.refreshVehicles(true);
    },

    updateVehicleCount: function () {
        var me = this;
        var n = (me.module.state.pilotVehicles || []).length;
        if (me.vehCountText) {
            me.vehCountText.setText(n ? (l('Объектов') + ': ' + n) : l('Объектов: 0'));
        }
    },

    refreshVehicles: function (silent) {
        var me = this;
        if (!silent) me.vehCountText.setText(l('Загрузка объектов…'));
        me.module.loadVehiclesFromPilot(function () {
            me.updateVehicleCount();
            if (!silent) {
                var n = (me.module.state.pilotVehicles || []).length;
                Ext.toast({
                    html: n ? (l('Объектов загружено') + ': ' + n)
                            : l('Объекты не найдены в дереве PILOT'),
                    align: 't', timeout: 2500
                });
            }
        });
    },

    // Браузер отчётов PILOT: поиск и пробный запуск
    openReportsBrowser: function () {
        var me = this;

        var store = Ext.create('Ext.data.Store', {
            fields: ['id', 'name', 'grp'], data: []
        });

        var grid = Ext.create('Ext.grid.Panel', {
            store: store, border: false, cls: 'pt-reports-grid',
            columns: [
                { text: 'ID', dataIndex: 'id', width: 70 },
                { text: l('Отчёт'), dataIndex: 'name', flex: 1 },
                { text: l('Группа'), dataIndex: 'grp', width: 170 }
            ]
        });

        var resultBox = Ext.create('Ext.Component', {
            cls: 'pt-report-result', autoScroll: true,
            html: '<div class="pt-report-wait">' + l('Выберите отчёт и нажмите «Проверить выбранный»') + '</div>'
        });

        var win = Ext.create('Ext.window.Window', {
            title: l('Отчёты PILOT'),
            width: 780, height: 580, modal: true, layout: 'border', cls: 'pt-reports-window',
            items: [
                { region: 'center', layout: 'fit', items: [grid] },
                { region: 'south', height: 210, split: true, layout: 'fit', items: [resultBox] }
            ],
            tbar: [
                {
                    xtype: 'textfield', emptyText: l('Поиск: points, data, точно…'), flex: 1,
                    listeners: {
                        change: function (f, v) {
                            store.clearFilter();
                            if (!v) return;
                            store.filterBy(function (r) {
                                var s = (r.get('name') + ' ' + r.get('grp')).toLowerCase();
                                return s.indexOf(String(v).toLowerCase()) >= 0;
                            });
                        }
                    }
                },
                {
                    text: l('Проверить выбранный'), cls: 'pt-btn-primary', iconCls: 'fa fa-play',
                    handler: function () {
                        var sel = grid.getSelectionModel().getSelection();
                        if (!sel.length) { Ext.Msg.alert(l('Внимание'), l('Выберите отчёт')); return; }
                        var dateIso = Ext.Date.format(me.dateField.getValue() || new Date(), 'Y-m-d');
                        // объекты могут быть ещё не загружены — отчёт запускаем без veh_id
                        var veh = ((me.module.state.pilotVehicles || [])[0] || {}).id || '';
                        resultBox.update('<div class="pt-report-wait">' + l('Запрос отчёта…') + '</div>');
                        if (!veh) {
                            resultBox.update('<div class="pt-report-wait">' +
                                l('Список объектов пуст — нажмите «Обновить объекты» в тулбаре и повторите') + '</div>');
                            return;
                        }
                        me.module.runPilotReport(sel[0].get('id'), dateIso, veh, function (status, text) {
                            resultBox.update(
                                '<div class="pt-report-head">' + l('HTTP') + ' ' + status + ' · ' +
                                text.length + ' ' + l('символов') + '</div>' +
                                '<pre class="pt-report-pre">' + Ext.String.htmlEncode(text.slice(0, 4000)) + '</pre>'
                            );
                        });
                    }
                }
            ],
            buttons: [{ text: l('Закрыть'), handler: function () { win.close(); } }]
        });
        win.show();

        me.module.fetchPilotReports(function (list) {
            if (!list) {
                resultBox.update('<div class="pt-report-wait">' + l('Не удалось получить список отчётов') + '</div>');
                return;
            }
            store.loadData(list.map(function (r) {
                return { id: r.id, name: r.name, grp: r.grp || r.group || '' };
            }));
            win.setTitle(l('Отчёты PILOT') + ' (' + list.length + ')');
        });
    },

    // Показывает, какие источники данных доступны в кабинете
    showProbe: function () {
        var me = this;
        var win = Ext.create('Ext.window.Window', {
            title: l('Проверка источников данных'),
            width: 640, height: 380, modal: true, layout: 'fit', cls: 'pt-probe-window',
            items: [{
                xtype: 'component', itemId: 'probeBody', cls: 'pt-probe-body', autoScroll: true,
                html: '<div class="pt-probe-wait">' + l('Проверяю доступные источники…') + '</div>'
            }],
            buttons: [{ text: l('Закрыть'), handler: function () { win.close(); } }]
        });
        win.show();

        me.module.probeBleSources(function (rows, veh) {
            var html = '<div class="pt-probe">';
            if (veh) {
                html += '<div class="pt-probe-head">' + l('Проверка на объекте') + ': ' +
                        Ext.String.htmlEncode(veh.number) + '</div>';
            }
            html += '<table class="pt-probe-table">';
            Ext.each(rows, function (r) {
                html += '<tr><td class="pt-probe-label">' + Ext.String.htmlEncode(r.label) +
                        '</td><td class="pt-probe-info">' + Ext.String.htmlEncode(r.info) + '</td></tr>';
            });
            html += '</table></div>';
            var body = win.down('#probeBody');
            if (body) body.update(html);
        });
    },

    refreshRoutes: function () {
        var me = this;
        var rows = [];
        Ext.each(me.module.getBleRoutes(), function (r) {
            rows.push({
                id: r.id, number: r.number, name: r.name,
                t1name: r.t1 ? r.t1.name : '', t1tag: r.t1 ? r.t1.tag : '',
                t2name: r.t2 ? r.t2.name : '', t2tag: r.t2 ? r.t2.tag : ''
            });
        });
        me.routesStore.loadData(rows);
    },

    openRouteForm: function (rec) {
        var me = this;
        var isEdit = !!rec;

        var win = Ext.create('Ext.window.Window', {
            title: isEdit ? l('Маршрут BLE') : l('Новый маршрут BLE'),
            width: 480, modal: true, layout: 'fit', cls: 'pt-ble-window',
            items: [{
                xtype: 'form', bodyPadding: 12,
                defaults: { anchor: '100%', labelWidth: 160 },
                items: [
                    { xtype: 'textfield', fieldLabel: l('Номер маршрута'), name: 'number', allowBlank: false, value: isEdit ? rec.get('number') : '' },
                    { xtype: 'textfield', fieldLabel: l('Название'), name: 'name', value: isEdit ? rec.get('name') : '' },
                    {
                        xtype: 'fieldset', title: l('Конечная 1'), margin: '8 0 0 0',
                        defaults: { anchor: '100%', labelWidth: 120 },
                        items: [
                            { xtype: 'textfield', fieldLabel: l('Название'), name: 't1name', value: isEdit ? rec.get('t1name') : '' },
                            { xtype: 'textfield', fieldLabel: l('UID метки'), name: 't1tag', value: isEdit ? rec.get('t1tag') : '' }
                        ]
                    },
                    {
                        xtype: 'fieldset', title: l('Конечная 2'), margin: '8 0 0 0',
                        defaults: { anchor: '100%', labelWidth: 120 },
                        items: [
                            { xtype: 'textfield', fieldLabel: l('Название'), name: 't2name', value: isEdit ? rec.get('t2name') : '' },
                            { xtype: 'textfield', fieldLabel: l('UID метки'), name: 't2tag', value: isEdit ? rec.get('t2tag') : '' }
                        ]
                    }
                ]
            }],
            buttons: [
                {
                    text: l('Сохранить'), cls: 'pt-btn-primary',
                    handler: function () {
                        var v = win.down('form').getValues();
                        if (!v.number) { Ext.Msg.alert(l('Ошибка'), l('Укажите номер маршрута')); return; }
                        if (!v.t1tag || !v.t2tag) { Ext.Msg.alert(l('Ошибка'), l('Укажите UID меток обеих конечных')); return; }
                        if (isEdit) me.module.updateBleRoute(rec.get('id'), v);
                        else me.module.addBleRoute(v);
                        win.close();
                        me.refreshRoutes();
                    }
                },
                { text: l('Отмена'), handler: function () { win.close(); } }
            ]
        });
        win.show();
    },

    compute: function () {
        var me = this;
        var dateIso = Ext.Date.format(me.dateField.getValue() || new Date(), 'Y-m-d');
        if (!me.module.getBleRoutes().length) {
            Ext.Msg.alert(l('Нет данных'), l('Сначала добавьте маршруты BLE'));
            return;
        }
        me.progressText.setText(l('Запрос данных…'));
        me.summaryStore.loadData([]);
        me._lastReport = null;

        me.module.computeBleReport(dateIso, function (done, total, veh) {
            me.progressText.setText(l('Обработано') + ' ' + done + ' / ' + total +
                (veh ? ' · ' + veh.number : ''));
        }, function (report) {
            me._lastReport = report;
            if (report && report.error === 'no-routes') {
                me.progressText.setText('');
                Ext.Msg.alert(l('Нет данных'), l('Справочник BLE пуст'));
                return;
            }
            if (report && report.error === 'no-vehicles') {
                me.progressText.setText('');
                Ext.Msg.alert(l('Нет данных'), l('Объекты клиента не загрузились'));
                return;
            }
            me.progressText.setText(l('Готово') + ': ' + report.processed + ' / ' + report.total);
            me.renderReport(report);
        });
    },

    renderReport: function (report) {
        var me = this;
        var rows = [];
        Ext.each(report.routes || [], function (r) {
            rows.push({
                id: r.id,
                route: (r.number ? '№' + r.number : r.name || '—'),
                terminals: (r.t1 && r.t1.name ? r.t1.name : '—') + ' — ' + (r.t2 && r.t2.name ? r.t2.name : '—'),
                buses: r.busCount,
                trips: r.totalTrips
            });
        });
        me.summaryStore.loadData(rows);

        // список маршрутов для вкладки «Детали»
        var comboRows = [];
        Ext.each(report.routes || [], function (r) {
            comboRows.push({ id: r.id, label: (r.number ? '№' + r.number : r.name || '') + ' · рейсов ' + r.totalTrips });
        });
        if (me.detailRouteCombo) {
            var store = me.detailRouteCombo.getStore();
            store.loadData(comboRows);
            if (comboRows.length && !store.findRecord('id', me.detailRouteCombo.getValue())) {
                me.detailRouteCombo.setValue(comboRows[0].id);
            } else {
                me.renderLegs();
            }
        }
    },

    // Рейсы выбранного маршрута: когда был на конечных и сколько в пути
    renderLegs: function () {
        var me = this;
        var report = me._lastReport;
        if (!report || !me.detailRouteCombo) return;
        var routeId = me.detailRouteCombo.getValue();
        var route = null;
        Ext.each(report.routes || [], function (r) { if (String(r.id) === String(routeId)) { route = r; return false; } });
        if (!route) { me.detailStore.loadData([]); return; }

        var t1 = (route.t1 && route.t1.name) || l('Конечная 1');
        var t2 = (route.t2 && route.t2.name) || l('Конечная 2');
        var rows = [];
        Ext.each(route.buses || [], function (b) {
            Ext.each(b.legs || [], function (leg) {
                var from = leg.from === 'A' ? t1 : t2;
                var to = leg.to === 'A' ? t1 : t2;
                rows.push({
                    bus: b.number,
                    from: from,
                    to: to,
                    dep: me.module.formatTime(leg.dep),
                    arr: me.module.formatTime(leg.arr),
                    minutes: Math.max(0, Math.round((leg.arr - leg.dep) / 60)),
                    _dep: leg.dep
                });
            });
        });
        rows.sort(function (a, b) { return a._dep - b._dep; });
        me.detailStore.loadData(rows);
    },

    openDetails: function (routeId) {
        var me = this;
        var report = me._lastReport;
        if (!report) return;
        var route = null;
        Ext.each(report.routes || [], function (r) { if (String(r.id) === String(routeId)) { route = r; return false; } });
        if (!route) return;

        var store = Ext.create('Ext.data.Store', {
            fields: ['number', 'trips', 'a2b', 'b2a', 'period'],
            data: (route.buses || []).map(function (b) {
                return {
                    number: b.number,
                    trips: b.trips,
                    a2b: b.a2b,
                    b2a: b.b2a,
                    period: me.module.formatTime(b.first) + '–' + me.module.formatTime(b.last)
                };
            })
        });

        var win = Ext.create('Ext.window.Window', {
            title: l('Маршрут') + ' ' + (route.number || '') + ' · ' + report.date,
            width: 620, height: 460, modal: true, layout: 'fit', cls: 'pt-ble-details',
            items: [{
                xtype: 'grid', store: store, border: false,
                emptyText: l('По этому маршруту рейсов не найдено'),
                columns: [
                    { text: l('Гос. номер'), dataIndex: 'number', flex: 1 },
                    { text: l('Рейсов'), dataIndex: 'trips', width: 80, align: 'center' },
                    { text: l('К1 → К2'), dataIndex: 'a2b', width: 80, align: 'center' },
                    { text: l('К2 → К1'), dataIndex: 'b2a', width: 80, align: 'center' },
                    { text: l('Период'), dataIndex: 'period', width: 120 }
                ]
            }],
            buttons: [{ text: l('Закрыть'), handler: function () { win.close(); } }]
        });
        win.show();
    }
});
