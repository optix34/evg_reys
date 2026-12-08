// passenger_transit/Module.js
// PILOT Extension: Пассажирские перевозки
// Backend: Node.js + SQLite (доступен через Ngrok)
// Frontend: GitHub Pages

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    extensionName: 'passenger_transit',

    backendBaseUrl: 'https://saggy-return-aide.ngrok-free.dev',

    getBackendUrl: function(action) {
        return this.backendBaseUrl + '/api/' + action;
    },

    // ==================== ЛОКАЛЬНОЕ ХРАНИЛИЩЕ ДАННЫХ ====================
    // Внешний бэкенд (ngrok) недоступен, поэтому маршруты, остановки, метки и
    // привязки ТС хранятся в localStorage браузера. Все запросы к backendBaseUrl
    // перехватываются и обслуживаются локально (installLocalApi).

    dbKey: 'passenger_transit_db_v1',

    initLocalDb: function () {
        var me = this;
        var raw = null;
        try {
            raw = window.localStorage.getItem(me.dbKey);
        } catch (e) {
            raw = null;
        }
        var db = null;
        if (raw) {
            try { db = Ext.decode(raw); } catch (e) { db = null; }
        }
        if (!db || typeof db !== 'object') db = {};
        db.routes = Ext.isArray(db.routes) ? db.routes : [];
        db.stopsCatalog = Ext.isArray(db.stopsCatalog) ? db.stopsCatalog : [];
        db.tags = Ext.isArray(db.tags) ? db.tags : [];
        db.vehicles = Ext.isArray(db.vehicles) ? db.vehicles : [];
        db.seq = db.seq || { route: 0, stop: 0, tag: 0, vehicle: 0 };
        me.db = db;
    },

    saveLocalDb: function () {
        try {
            window.localStorage.setItem(this.dbKey, Ext.encode(this.db));
        } catch (e) {
            Ext.log('passenger_transit: cannot save local db: ' + e.message);
        }
    },

    nextId: function (kind) {
        var seq = this.db.seq;
        seq[kind] = (seq[kind] || 0) + 1;
        return seq[kind];
    },

    findLocalRoute: function (routeId) {
        var found = null;
        Ext.each(this.db.routes, function (r) {
            if (String(r.id) === String(routeId)) { found = r; return false; }
        });
        return found;
    },

    localRoutesWithCounts: function () {
        var me = this;
        return Ext.Array.map(me.db.routes, function (r) {
            var copy = Ext.apply({}, r);
            copy.vehicle_count = me.db.vehicles.filter(function (v) {
                return String(v.route_id) === String(r.id);
            }).length;
            copy.stops = r.stops || [];
            return copy;
        });
    },

    // Перехват запросов к внешнему бэкенду: отвечаем локально, синхронно
    installLocalApi: function () {
        var me = this;
        if (me.localApiInstalled) return;
        me.localApiInstalled = true;
        var base = me.backendBaseUrl;
        var origRequest = Ext.Ajax.request;

        Ext.Ajax.request = function (options) {
            var url = options && options.url;
            if (typeof url === 'string' && base && url.indexOf(base) === 0) {
                var action = url.substring(base.length).replace(/^\/+/, '').replace(/^api\//, '');
                var payload;
                try {
                    payload = me.localApi(action, options);
                } catch (e) {
                    Ext.log('passenger_transit: local api error: ' + e.message);
                    payload = { success: false, error: e.message };
                }
                var response = { responseText: Ext.encode(payload), status: 200, responseXML: null };
                if (options.success) options.success.call(options.scope || me, response, options);
                if (options.callback) options.callback.call(options.scope || me, options, true, response);
                return { abort: Ext.emptyFn };
            }
            return origRequest.apply(Ext.Ajax, arguments);
        };
    },

    localApi: function (action, options) {
        var me = this;
        var method = (options.method || 'GET').toUpperCase();
        var data = options.jsonData || {};
        var parts = String(action).split('/');
        var entity = parts[0];
        var id = parts[1];

        // --- маршруты ---
        if (entity === 'routes' && !id) {
            if (method === 'GET') {
                return { success: true, routes: me.localRoutesWithCounts() };
            }
            if (method === 'POST') {
                var route = {
                    id: me.nextId('route'),
                    name: data.name || 'Маршрут ' + (me.db.routes.length + 1),
                    route_number: data.route_number || '',
                    created_at: new Date().toISOString(),
                    stops: [],
                    forward_points: [],
                    backward_points: []
                };
                Ext.apply(route, data);
                route.id = me.db.seq.route;
                me.db.routes.push(route);
                me.saveLocalDb();
                return { success: true, id: route.id, route: route };
            }
        }

        if (entity === 'routes' && id) {
            var routeFound = me.findLocalRoute(id);
            if (method === 'PUT') {
                if (routeFound) {
                    Ext.apply(routeFound, data);
                    me.saveLocalDb();
                }
                return { success: true };
            }
            if (method === 'DELETE') {
                me.db.routes = me.db.routes.filter(function (r) { return String(r.id) !== String(id); });
                me.db.vehicles = me.db.vehicles.filter(function (v) { return String(v.route_id) !== String(id); });
                me.saveLocalDb();
                return { success: true };
            }
            if (method === 'GET') return { success: true, route: routeFound };
        }

        // --- справочник остановок ---
        if (entity === 'stops-catalog' && !id) {
            if (method === 'GET') return { success: true, stops: me.db.stopsCatalog };
            if (method === 'POST') {
                var stop = {
                    id: me.nextId('stop'),
                    name: '',
                    lat: 0,
                    lon: 0,
                    radius: 30
                };
                Ext.apply(stop, data);
                stop.id = me.db.seq.stop;
                me.db.stopsCatalog.push(stop);
                me.saveLocalDb();
                return { success: true, id: stop.id, stop: stop };
            }
        }

        if (entity === 'stops-catalog' && id) {
            var stopIdx = -1;
            Ext.each(me.db.stopsCatalog, function (s, i) { if (String(s.id) === String(id)) { stopIdx = i; return false; } });
            if (method === 'PUT') {
                if (stopIdx >= 0) {
                    Ext.apply(me.db.stopsCatalog[stopIdx], data);
                    me.saveLocalDb();
                }
                return { success: true };
            }
            if (method === 'DELETE') {
                if (stopIdx >= 0) me.db.stopsCatalog.splice(stopIdx, 1);
                me.saveLocalDb();
                return { success: true };
            }
        }

        // --- привязка ТС к маршруту ---
        if (entity === 'vehicles' && !id) {
            if (method === 'POST') {
                var already = false;
                Ext.each(me.db.vehicles, function (v) {
                    if (String(v.route_id) === String(data.route_id) && String(v.vehicle_id) === String(data.vehicle_id)) {
                        already = true;
                        return false;
                    }
                });
                if (!already) {
                    me.db.vehicles.push({
                        id: me.nextId('vehicle'),
                        route_id: data.route_id,
                        vehicle_id: String(data.vehicle_id),
                        vehicle_number: data.vehicle_number || ''
                    });
                    me.saveLocalDb();
                }
                return { success: true };
            }
            if (method === 'DELETE') {
                me.db.vehicles = me.db.vehicles.filter(function (v) {
                    return !(String(v.route_id) === String(data.route_id) && String(v.vehicle_id) === String(data.vehicle_id));
                });
                me.saveLocalDb();
                return { success: true };
            }
        }

        if (entity === 'vehicles' && id) {
            var bound = me.db.vehicles.filter(function (v) { return String(v.route_id) === String(id); });
            return { success: true, vehicles: bound };
        }

        // --- точки линии маршрута ---
        if (entity === 'route-points') {
            var routeForPoints = me.findLocalRoute(data.route_id);
            if (routeForPoints) {
                var key = data.direction === 'backward' ? 'backward_points' : 'forward_points';
                routeForPoints[key] = Ext.isArray(data.points) ? data.points : [];
                me.saveLocalDb();
            }
            return { success: true };
        }

        // --- RFID метки ---
        if (entity === 'rfid-tags') {
            if (method === 'GET') return { success: true, tags: me.db.tags };
            if (method === 'POST') {
                var tag = { id: me.nextId('tag') };
                Ext.apply(tag, data);
                tag.id = me.db.seq.tag;
                me.db.tags.push(tag);
                me.saveLocalDb();
                return { success: true, id: tag.id, tag: tag };
            }
        }

        // --- аналитика рейсов (локально не считается) ---
        if (entity === 'trips') {
            if (id === 'track') return { success: true, track: [], trips_count: 0 };
            if (id === 'timeline') return { success: true, timeline: { hours: [], trips: [] } };
        }

        return { success: false, error: 'unknown action: ' + action };
    },


    state: {
        currentPanel: 'routes',  // 'routes' | 'route-edit' | 'stops' | 'stop-edit'

        // Справочники
        stopsCatalog: [],
        rfidTags: [],

        // Маршруты
        routes: [],
        selectedRoute: null,
        selectedVehicle: null,
        editingRoute: null,

        // Слои карты
        mapLayers: {
            routes: {},
            stopsCatalog: {},
            routeStops: {},
            vehicles: {},
            tracks: {},
            editingPolyline: null,
            editingPoints: [],
            editingStopZone: null
        },

        // Режимы
        editMode: false,
        addStopMode: false,
        routeEditMode: false,
        editDirection: 'forward',
        editingStop: null,

        // PILOT данные
        pilotVehicles: [],
        isTabActive: false
    },

    getModuleBaseUrl: function () {
        var scripts = document.getElementsByTagName('script');
        for (var i = 0; i < scripts.length; i++) {
            var src = scripts[i].src || '';
            if (src.indexOf('Module.js') !== -1) {
                return src.substring(0, src.lastIndexOf('Module.js'));
            }
        }
        return '/store/passenger_transit/';
    },

    initModule: function () {
        var me = this;

        // ========================================================================
        // ОБХОД ПРЕДУПРЕЖДЕНИЯ NGROK (Free Tier)
        // ========================================================================
        Ext.Ajax.on('beforerequest', function(conn, options) {
            options.headers = options.headers || {};
            options.headers['ngrok-skip-browser-warning'] = 'true';
        });
        // ========================================================================

        // Load CSS
        var cssHref = me.getModuleBaseUrl() + 'style.css';
        if (!document.querySelector('link[href="' + cssHref + '"]')) {
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = cssHref;
            document.head.appendChild(link);
        }

        // ========================================================================
        // СОЗДАЕМ ПАНЕЛИ
        // ========================================================================

        // Дерево маршрутов (верхняя часть)
        me.routeTree = Ext.create('Store.passenger_transit.view.RouteTree', { module: me });

        // Грид ТС маршрута (нижняя часть)
        me.vehiclesGrid = Ext.create('Store.passenger_transit.view.RouteVehiclesGrid', { module: me });

        // Панель редактирования маршрута
        me.routeEditPanel = Ext.create('Store.passenger_transit.view.RouteEditPanel', { module: me });

        // Справочник остановок
        me.stopsCatalogPanel = Ext.create('Store.passenger_transit.view.StopsCatalogPanel', { module: me });

        // Панель редактирования остановки
        me.stopEditPanel = Ext.create('Store.passenger_transit.view.StopEditPanel', { module: me });

        // ========================================================================
        // КОНТЕЙНЕР ДЛЯ РЕЖИМА "МАРШРУТЫ": ДЕРЕВО + ГРИД ТС
        // ========================================================================
        me.routesContent = Ext.create('Ext.panel.Panel', {
            layout: 'border',
            border: false,
            bodyBorder: false,
            items: [
                { region: 'center', layout: 'fit', border: false, items: [me.routeTree] },
                {
                    region: 'south', height: 220, split: true, collapsible: true,
                    collapseDirection: 'down', title: l('ТС маршрута'), titleCollapse: true,
                    layout: 'fit', border: false, items: [me.vehiclesGrid]
                }
            ]
        });

        // Card-контейнер для переключения между режимами
        me.leftContent = Ext.create('Ext.panel.Panel', {
            layout: 'card',
            border: false,
            bodyBorder: false,
            activeItem: 0,
            items: [
                me.routesContent,       // 0 - Дерево маршрутов + ТС
                me.routeEditPanel,      // 1 - Редактирование маршрута
                me.stopsCatalogPanel,   // 2 - Справочник остановок
                me.stopEditPanel        // 3 - Редактирование остановки
            ]
        });

        // Тулбар-переключатель
        me.panelSwitcher = Ext.create('Ext.toolbar.Toolbar', {
            dock: 'top',
            cls: 'pt-panel-switcher',
            items: [
                {
                    text: l('Маршруты'), iconCls: 'fa fa-route',
                    enableToggle: true, toggleGroup: 'panelSwitch', pressed: true, flex: 1,
                    handler: function() { me.switchPanel('routes'); }
                },
                {
                    text: l('Остановки'), iconCls: 'fa fa-map-marker',
                    enableToggle: true, toggleGroup: 'panelSwitch', flex: 1,
                    handler: function() { me.switchPanel('stops'); }
                }
            ]
        });

        me.navContainer = Ext.create('Ext.panel.Panel', {
            layout: 'fit', border: false,
            dockedItems: [me.panelSwitcher],
            items: [me.leftContent]
        });

        // Navigation tab
        me.navTab = Ext.create('Pilot.utils.LeftBarPanel', {
            title: l('Рейсы'), iconCls: 'fa fa-bus', iconAlign: 'top',
            minimized: false, width: 440, layout: 'fit',
            items: [me.navContainer]
        });

        // ВАЖНО: НЕ устанавливаем map_frame, чтобы карта PILOT оставалась видимой
        me.navTab.map_frame = null;

        // Integrate with PILOT skeleton
        if (window.skeleton && skeleton.navigation && skeleton.mapframe) {
            skeleton.navigation.add(me.navTab);

            // Add header button
            if (skeleton.header && skeleton.header.insert) {
                skeleton.header.insert(6, {
                    xtype: 'button',
                    cls: 'header_tool passenger_transit-header-btn',
                    iconCls: 'fa fa-route',
                    tooltip: l('Пассажирские перевозки'),
                    handler: function () { skeleton.navigation.setActiveTab(me.navTab); },
                    scope: me
                });
            }

            // Обработчик переключения вкладок
            if (skeleton.navigation.on) {
                skeleton.navigation.on('tabchange', function(tabPanel, newTab) {
                    if (newTab === me.navTab) me.onTabActivated();
                    else me.onTabDeactivated();
                });
            }

            // Локальное хранилище данных расширения (внешний бэкенд недоступен)
            me.initLocalDb();
            me.installLocalApi();

            // Load data
            me.loadStopsCatalog();
            me.loadRfidTags();
            me.loadRoutes();
            me.loadVehiclesFromPilot();
            me.startVehicleRefresh();

            // Создаем док-панели (мнемосхема справа, график рейсов снизу) после инициализации
            setTimeout(function () {
                me.createDockPanels();
                if (skeleton.navigation.getActiveTab && skeleton.navigation.getActiveTab() === me.navTab) {
                    me.onTabActivated();
                }
            }, 500);
        } else {
            Ext.log('passenger_transit: skeleton not found');
        }
    },

    // ==================== ПЕРЕКЛЮЧЕНИЕ ПАНЕЛЕЙ ====================

    switchPanel: function(panelName) {
        var me = this;
        me.state.currentPanel = panelName;

        var indexMap = {
            'routes': 0,
            'route-edit': 1,
            'stops': 2,
            'stop-edit': 3
        };

        var index = indexMap[panelName];
        if (index !== undefined) {
            me.leftContent.getLayout().setActiveItem(index);
        }

        if (panelName === 'routes' || panelName === 'stops') {
            me.exitAddStopMode();
            me.state.editingRoute = null;
        }
    },

    onTabActivated: function() {
        var me = this;
        me.state.isTabActive = true;
        me.drawAllCatalogStops();
        me.showDockedPanels();
        me.loadVehiclesFromPilot(function () {
            me.drawVehicleMarkers();
        });
    },

    onTabDeactivated: function() {
        this.state.isTabActive = false;
        this.clearAllCatalogStops();
        this.hideDockedPanels();
        this.clearVehicleMarkers();
    },

    // ==================== ДОК-ПАНЕЛИ: МНЕМОСХЕМА СПРАВА, ГРАФИК РЕЙСОВ СНИЗУ ====================

    showDockedPanels: function() {
        var me = this;
        if (!me.docksReady) return;
        if (me.timelineDock) me.timelineDock.show();
        if (me.memoDock) me.memoDock.show();
        me.relayoutMap();
    },

    hideDockedPanels: function() {
        var me = this;
        if (!me.docksReady) return;
        if (me.timelineDock) me.timelineDock.hide();
        if (me.memoDock) me.memoDock.hide();
        me.relayoutMap();
    },

    relayoutMap: function() {
        var me = this;
        var frame = me.getMapFrame();
        if (frame && frame.updateLayout) {
            try {
                frame.updateLayout();
            } catch (e) {
                Ext.log('passenger_transit: frame updateLayout failed: ' + e.message);
            }
        }
        // Leaflet пересчитывает размер после изменения layout — даём layout время примениться
        setTimeout(function() { me.refreshMapSize(); }, 60);
        setTimeout(function() { me.refreshMapSize(); }, 300);
    },

    refreshMapSize: function() {
        var map = this.getPilotMap();
        if (map && map.checkResize) {
            try {
                map.checkResize();
            } catch (e) {
                // карта могла быть ещё не готова — не критично
            }
        }
    },

    getPilotMap: function() {
        try {
            if (window.getActiveTabMapContainer) {
                var active = window.getActiveTabMapContainer();
                if (active) return active;
            }
        } catch (e) {
            // helper может быть недоступен в этой версии PILOT
        }
        return window.mapContainer || null;
    },

    getMapFrame: function() {
        if (window.skeleton) {
            return skeleton.mapframe || skeleton.map_frame || null;
        }
        return null;
    },

    getMapHostEl: function() {
        var map = this.getPilotMap();
        if (!map) return null;
        var leaflet = map;
        if (map.getMap) {
            try {
                leaflet = map.getMap();
            } catch (e) {
                leaflet = null;
            }
        }
        if (!leaflet && map.map) leaflet = map.map;
        var el = leaflet && leaflet.getContainer ? leaflet.getContainer() : null;
        return el ? el.parentElement : null;
    },

    buildDock: function(cfg) {
        return Ext.create('Ext.panel.Panel', {
            title: cfg.title,
            cls: 'pt-dock ' + cfg.cls,
            border: false,
            frame: false,
            header: { height: 32, titleAlign: 'left' },
            layout: 'fit',
            bodyPadding: 0,
            margin: 0,
            hidden: true,
            items: cfg.items
        });
    },

    createDockPanels: function() {
        var me = this;
        if (me.docksReady || me.docksCreating) return;
        me.docksCreating = true;

        var frame = me.getMapFrame();
        if (!frame || !frame.rendered) {
            // ждём, пока PILOT отрисует map frame
            me.dockAttempts = (me.dockAttempts || 0) + 1;
            me.docksCreating = false;
            if (me.dockAttempts <= 20) {
                setTimeout(function() { me.createDockPanels(); }, 300);
            } else {
                Ext.log('passenger_transit: map frame not found, dock panels are not mounted');
            }
            return;
        }

        me.memoPanel = Ext.create('Store.passenger_transit.view.RouteMemoPanel', { module: me });
        me.timelinePanel = Ext.create('Store.passenger_transit.view.TimelinePanel', { module: me });

        me.memoDock = me.buildDock({ title: l('Мнемосхема'), cls: 'pt-dock-memo', items: [me.memoPanel] });
        me.timelineDock = me.buildDock({ title: l('График рейсов'), cls: 'pt-dock-timeline', items: [me.timelinePanel] });

        me.memoDock.setWidth(360);
        me.timelineDock.setHeight(240);

        if (Ext.isFunction(frame.addDocked)) {
            try {
                // Порядок важен: сначала нижняя панель (на всю ширину карты), затем правая (над ней)
                frame.addDocked([me.timelineDock, me.memoDock]);
                me.dockMode = 'frame';
            } catch (e) {
                Ext.log('passenger_transit: addDocked failed: ' + e.message);
                me.dockMode = null;
            }
        }

        if (!me.dockMode) {
            if (me.mountDocksAsOverlay()) {
                me.dockMode = 'overlay';
            } else {
                me.docksCreating = false;
                Ext.log('passenger_transit: dock panels could not be mounted');
                return;
            }
        }

        me.docksReady = true;
        me.docksCreating = false;
        Ext.log('passenger_transit: dock panels mounted (' + me.dockMode + ')');

        if (me.state.isTabActive) me.showDockedPanels();
    },

    // Резервный вариант: если map frame не Ext-контейнер, кладём панели поверх области карты
    mountDocksAsOverlay: function() {
        var me = this;
        var host = me.getMapHostEl();
        if (!host) {
            Ext.log('passenger_transit: map host element not found, overlay docks are not mounted');
            return false;
        }
        var hostEl = Ext.get(host);
        if (hostEl.getStyle('position') === 'static') {
            hostEl.setStyle('position', 'relative');
        }
        var bottomEl = Ext.DomHelper.append(host, {
            tag: 'div', cls: 'pt-dock-overlay pt-dock-overlay-bottom', id: 'pt-dock-bottom'
        }, true);
        var rightEl = Ext.DomHelper.append(host, {
            tag: 'div', cls: 'pt-dock-overlay pt-dock-overlay-right', id: 'pt-dock-right'
        }, true);
        me.timelineDock.render(bottomEl);
        me.memoDock.render(rightEl);
        return true;
    },

    // ==================== PILOT API INTEGRATION ====================

    // Источники объектов: сначала пользовательский tree.php, затем API админки и пользовательский API
    vehicleSources: [
        { url: '/ax/tree.php', params: { vehs: 1, state: 1, lat: 1, lon: 1, dir: 1, speed: 1 }, label: 'tree.php' },
        { url: '/backend/api.php', params: { cmd: 'vehicles', node: 1 }, label: 'admin api vehicles' },
        { url: '/api/api.php', params: { cmd: 'list', node: 1 }, label: 'user api list' }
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
                var vehicles = me.parsePilotTree(data);
                if (vehicles.length) {
                    me.state.pilotVehicles = vehicles;
                    me.state.vehiclesSource = src.label;
                    me.state.vehiclesRaw = text.slice(0, 900);
                    Ext.log('passenger_transit: vehicles loaded from ' + src.label + ': ' + vehicles.length);
                    if (callback) callback.call(me, vehicles);
                } else {
                    me.state.vehiclesDebug = me.state.vehiclesDebug || [];
                    me.state.vehiclesDebug.push(src.label + ': 0 (' + text.slice(0, 160) + ')');
                    me.loadVehiclesFromSource(index + 1, callback);
                }
            },
            failure: function (resp) {
                me.state.vehiclesDebug = me.state.vehiclesDebug || [];
                me.state.vehiclesDebug.push(src.label + ': запрос не выполнен' + (resp && resp.status ? ' (' + resp.status + ')' : ''));
                me.loadVehiclesFromSource(index + 1, callback);
            }
        });
    },

    // Терпимый разбор: поддерживаем дерево PILOT, плоские списки админского и пользовательского API
    parsePilotTree: function (data) {
        var me = this;
        var vehicles = [];
        var seen = {};

        function addVehicle(obj, groupName) {
            if (!obj || typeof obj !== 'object') return;
            var id = obj.id != null ? obj.id : (obj.agentid != null ? obj.agentid : obj.veh_id);
            if (id == null || id === '') return;
            var key = String(id);
            if (seen[key]) return;
            seen[key] = true;

            var number = obj.number || obj.vehiclenumber || obj.plate || obj.name || obj.text || '';
            var lat = obj.lat != null ? obj.lat : (obj.latitude != null ? obj.latitude : 0);
            var lon = obj.lon != null ? obj.lon : (obj.lng != null ? obj.lng : (obj.longitude != null ? obj.longitude : 0));

            vehicles.push({
                id: id,
                name: obj.name || obj.text || number || ('ID ' + id),
                number: number || ('ID ' + id),
                group: obj.folder || obj.group || groupName || '',
                lat: parseFloat(lat) || 0,
                lon: parseFloat(lon) || 0,
                dir: obj.dir || 0,
                speed: obj.speed || 0,
                online: obj.state === 1 || obj.online === true || obj.on === 1
            });
        }

        function walk(items, parentGroup) {
            if (!Ext.isArray(items)) return;
            Ext.each(items, function (item) {
                if (!item || typeof item !== 'object') return;
                var children = item.children || (item.veh && item.veh.children);
                if (Ext.isArray(children) && children.length) {
                    walk(children, item.name || item.text || item.folder || parentGroup);
                    return;
                }
                var obj = item.veh || item.vehicle || item;
                addVehicle(obj, item.folder || parentGroup);
            });
        }

        if (Ext.isArray(data)) {
            walk(data, '');
        } else if (data && Ext.isArray(data.data)) {
            walk(data.data, '');
        } else if (data && Ext.isArray(data.list)) {
            walk(data.list, '');
        } else if (data && Ext.isArray(data.vehicles)) {
            walk(data.vehicles, '');
        } else if (data && Ext.isArray(data.tree)) {
            walk(data.tree, '');
        }
        return vehicles;
    },

    // Диагностика: что ответили источники объектов
    showVehiclesDiagnostics: function () {
        var me = this;
        var info = 'Загружено объектов: ' + ((me.state.pilotVehicles || []).length) + '\n' +
                   'Источник: ' + (me.state.vehiclesSource || '—') + '\n\n' +
                   'Ответы:\n' + ((me.state.vehiclesDebug || []).join('\n') || '—');
        Ext.Msg.alert(l('Диагностика загрузки ТС'), '<pre style="white-space:pre-wrap;font-size:11px;max-height:320px;overflow:auto">' +
            Ext.String.htmlEncode(info) + '</pre>');
    },

    // ==================== RFID МЕТКИ ====================

    loadRfidTags: function () {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('rfid-tags'),
            method: 'GET',
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) me.state.rfidTags = data.tags || [];
            },
            failure: function () { Ext.log('passenger_transit: failed to load RFID tags'); }
        });
    },

    // ==================== СПРАВОЧНИК ОСТАНОВОК ====================

    loadStopsCatalog: function () {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('stops-catalog'),
            method: 'GET',
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    me.state.stopsCatalog = data.stops || [];
                    me.refreshStopsCatalogPanel();
                    if (me.state.isTabActive) me.drawAllCatalogStops();
                }
            },
            failure: function () { Ext.log('passenger_transit: failed to load stops catalog'); }
        });
    },

    createStopInCatalog: function(stopData) {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('stops-catalog'),
            method: 'POST',
            jsonData: stopData,
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    Ext.toast({ html: l('Остановка добавлена'), align: 't', timeout: 2500 });
                    me.loadStopsCatalog();
                    me.switchPanel('stops');
                } else {
                    Ext.Msg.alert(l('Ошибка'), data.error || l('Не удалось добавить'));
                }
            },
            failure: function () { Ext.Msg.alert(l('Ошибка'), l('Ошибка соединения')); }
        });
    },

    updateStopInCatalog: function(stopId, updates) {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('stops-catalog/' + stopId),
            method: 'PUT',
            jsonData: updates,
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    Ext.toast({ html: l('Остановка обновлена'), align: 't', timeout: 2000 });
                    me.loadStopsCatalog();
                    me.switchPanel('stops');
                } else {
                    Ext.Msg.alert(l('Ошибка'), data.error || l('Не удалось обновить'));
                }
            },
            failure: function () { Ext.Msg.alert(l('Ошибка'), l('Ошибка соединения')); }
        });
    },

    deleteStopFromCatalog: function(stopId) {
        var me = this;
        Ext.Msg.confirm(
            l('Удаление остановки'),
            l('Вы уверены, что хотите удалить остановку?'),
            function (btn) {
                if (btn === 'yes') {
                    Ext.Ajax.request({
                        url: me.getBackendUrl('stops-catalog/' + stopId),
                        method: 'DELETE',
                        success: function (resp) {
                            var data = Ext.decode(resp.responseText);
                            if (data.success) {
                                Ext.toast({ html: l('Остановка удалена'), align: 't', timeout: 2000 });
                                me.loadStopsCatalog();
                            } else {
                                Ext.Msg.alert(l('Ошибка'), data.error || l('Не удалось удалить'));
                            }
                        }
                    });
                }
            }
        );
    },

    // ========================================================================
    // ОТОБРАЖЕНИЕ ОСТАНОВОК НА КАРТЕ (МАРКЕРЫ-ПОЗИЦИИ)
    // ========================================================================

    drawAllCatalogStops: function() {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        me.clearAllCatalogStops();
        me.state.stopsCatalog.forEach(function(stop) { me.drawCatalogStop(stop); });
    },

    drawCatalogStop: function(stop) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;

        var icon = L.divIcon({
            className: 'pt-catalog-stop-pin',
            html: '<div class="pt-catalog-stop-pin-inner" title="' + Ext.String.htmlEncode(stop.name) + '">' +
                  '<i class="fa fa-map-marker"></i></div>',
            iconSize: [30, 42], iconAnchor: [15, 42], popupAnchor: [0, -42]
        });

        var marker = L.marker([stop.lat, stop.lon], {
            icon: icon, title: stop.name, zIndexOffset: 100
        }).addTo(map.map);

        var popupHtml = '<div class="pt-stop-popup">' +
            '<b>' + Ext.String.htmlEncode(stop.name) + '</b>';
        if (stop.identifier) {
            popupHtml += '<br/><small><b>' + l('ID') + ':</b> ' + Ext.String.htmlEncode(stop.identifier) + '</small>';
        }
        popupHtml += '<br/><small>' + l('Радиус') + ': ' + (stop.radius || 30) + ' м</small>' +
            '<br/><small>' + stop.lat.toFixed(6) + ', ' + stop.lon.toFixed(6) + '</small>';
        if (stop.rfid_code) {
            popupHtml += '<br/><small><i class="fa fa-microchip"></i> RFID: <b>' + Ext.String.htmlEncode(stop.rfid_code) + '</b></small>';
        }
        popupHtml += '</div>';
        marker.bindPopup(popupHtml);

        marker.on('click', function(e) {
            L.DomEvent.stopPropagation(e);
            map.map.setView([stop.lat, stop.lon], 17, { animate: true });
        });

        me.state.mapLayers.stopsCatalog[stop.id] = { marker: marker, data: stop };
    },

    clearAllCatalogStops: function() {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        Object.keys(me.state.mapLayers.stopsCatalog).forEach(function(key) {
            var layer = me.state.mapLayers.stopsCatalog[key];
            if (layer.marker) map.map.removeLayer(layer.marker);
        });
        me.state.mapLayers.stopsCatalog = {};
    },

    removeCatalogStopMarker: function(stopId) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        var layer = me.state.mapLayers.stopsCatalog[stopId];
        if (layer && layer.marker) {
            map.map.removeLayer(layer.marker);
            delete me.state.mapLayers.stopsCatalog[stopId];
        }
    },

    restoreCatalogStopMarker: function(stop) {
        if (!this.state.mapLayers.stopsCatalog[stop.id]) {
            this.drawCatalogStop(stop);
        }
    },

    refreshStopsCatalogPanel: function() {
        if (this.stopsCatalogPanel) this.stopsCatalogPanel.loadStops(this.state.stopsCatalog);
    },

    // ========================================================================
    // РЕЖИМ ДОБАВЛЕНИЯ НОВОЙ ОСТАНОВКИ
    // ========================================================================

    enterAddStopMode: function() {
        var me = this;
        if (me.state.addStopMode) return;
        me.state.addStopMode = true;
        me.state.editingStop = null;

        me.switchPanel('stop-edit');
        me.stopEditPanel.resetForm();
        me.stopEditPanel.setMode('create');

        var map = me.getPilotMap();
        if (!map || !map.map) return;

        me._addStopClickHandler = function(e) {
            if (!me.state.addStopMode) return;
            me.stopEditPanel.setCoords(e.latlng.lat, e.latlng.lng);
            if (!me.state.mapLayers.editingStopZone) {
                me._createEditingZone(e.latlng.lat, e.latlng.lng, 30);
            } else {
                me.state.mapLayers.editingStopZone.circle.setLatLng([e.latlng.lat, e.latlng.lng]);
                me._updateEditingZoneMarkers();
            }
        };

        map.map.on('click', me._addStopClickHandler);
        map.map.getContainer().style.cursor = 'crosshair';

        Ext.toast({
            html: l('Кликните по карте для указания координат остановки'),
            align: 't', timeout: 5000
        });
    },

    editCatalogStop: function(stop) {
        var me = this;
        me.state.editingStop = stop;
        me.exitAddStopMode();

        me.removeCatalogStopMarker(stop.id);
        me.switchPanel('stop-edit');
        me.stopEditPanel.setMode('edit');
        me.stopEditPanel.loadStopData(stop);
        me._createEditingZone(stop.lat, stop.lon, stop.radius || 30);

        var map = me.getPilotMap();
        if (map && map.map) map.map.setView([stop.lat, stop.lon], 17, { animate: true });
    },

    focusOnStop: function(stop) {
        var map = this.getPilotMap();
        if (map && map.map) map.map.setView([stop.lat, stop.lon], 17, { animate: true });
    },

    exitAddStopMode: function() {
        var me = this;
        me.state.addStopMode = false;
        var map = me.getPilotMap();
        if (map && map.map) {
            if (me._addStopClickHandler) map.map.off('click', me._addStopClickHandler);
            map.map.getContainer().style.cursor = '';
        }
        me.removeEditingStopZone();
    },

    _createEditingZone: function(lat, lon, radius) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        me.removeEditingStopZone();

        var previewCircle = L.circle([lat, lon], {
            radius: radius, color: '#f59e0b', fillColor: '#fef3c7',
            fillOpacity: 0.4, weight: 2, dashArray: '5, 5'
        }).addTo(map.map);

        var centerMarker = L.marker([lat, lon], {
            draggable: true,
            icon: L.divIcon({
                className: 'pt-stop-edit-center',
                html: '<div class="pt-stop-edit-center-inner"></div>',
                iconSize: [20, 20], iconAnchor: [10, 10]
            })
        }).addTo(map.map);

        var radiusMarker = L.marker([lat, lon], {
            draggable: true,
            icon: L.divIcon({
                className: 'pt-stop-edit-radius',
                html: '<div class="pt-stop-edit-radius-inner"></div>',
                iconSize: [16, 16], iconAnchor: [8, 8]
            })
        }).addTo(map.map);

        function updateRadiusMarkerPosition() {
            var c = previewCircle.getLatLng();
            var r = previewCircle.getRadius();
            radiusMarker.setLatLng([c.lat, c.lng + r / 111000]);
        }
        updateRadiusMarkerPosition();

        centerMarker.on('drag', function(e) {
            var ll = e.target.getLatLng();
            previewCircle.setLatLng(ll);
            updateRadiusMarkerPosition();
            me.stopEditPanel.setCoords(ll.lat, ll.lng);
        });

        radiusMarker.on('drag', function(e) {
            var center = previewCircle.getLatLng();
            var edge = e.target.getLatLng();
            previewCircle.setRadius(Math.max(5, center.distanceTo(edge)));
            me.stopEditPanel.setRadius(Math.round(previewCircle.getRadius()));
        });

        me.state.mapLayers.editingStopZone = {
            circle: previewCircle, centerMarker: centerMarker, radiusMarker: radiusMarker,
            updateRadiusMarkerPosition: updateRadiusMarkerPosition
        };
    },

    _updateEditingZoneMarkers: function() {
        var zone = this.state.mapLayers.editingStopZone;
        if (zone && zone.updateRadiusMarkerPosition) zone.updateRadiusMarkerPosition();
    },

    removeEditingStopZone: function() {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        var zone = me.state.mapLayers.editingStopZone;
        if (zone) {
            if (zone.circle) map.map.removeLayer(zone.circle);
            if (zone.centerMarker) map.map.removeLayer(zone.centerMarker);
            if (zone.radiusMarker) map.map.removeLayer(zone.radiusMarker);
            me.state.mapLayers.editingStopZone = null;
        }
    },

    saveStopFromPanel: function(data) {
        var me = this;
        var zone = me.state.mapLayers.editingStopZone;
        var lat = zone ? zone.circle.getLatLng().lat : data.lat;
        var lon = zone ? zone.circle.getLatLng().lng : data.lon;
        var radius = zone ? Math.round(zone.circle.getRadius()) : data.radius;

        var stopData = {
            name: data.name,
            identifier: data.identifier || null,
            description: data.description || null,
            lat: lat, lon: lon, radius: radius,
            rfid_tag_id: data.rfid_tag_id || null
        };

        if (me.state.editingStop) {
            me.updateStopInCatalog(me.state.editingStop.id, stopData);
        } else {
            me.createStopInCatalog(stopData);
        }
        me.state.editingStop = null;
        me.exitAddStopMode();
    },

    cancelStopEdit: function() {
        var me = this;
        var editingStop = me.state.editingStop;
        me.state.editingStop = null;
        me.exitAddStopMode();
        if (editingStop) me.restoreCatalogStopMarker(editingStop);
        me.switchPanel('stops');
    },

    // ========================================================================
    // РЕДАКТИРОВАНИЕ МАРШРУТА (НОВОЕ)
    // ========================================================================

    enterAddRouteMode: function() {
        var me = this;
        me.state.editingRoute = null;
        me.switchPanel('route-edit');
        me.routeEditPanel.resetForm();
        me.routeEditPanel.setMode('create');
    },

    editRoute: function(route) {
        var me = this;
        me.state.editingRoute = route;
        me.switchPanel('route-edit');
        me.routeEditPanel.setMode('edit');
        me.routeEditPanel.loadRouteData(route);
    },

    saveRouteFromPanel: function(data) {
        var me = this;

        if (me.state.editingRoute) {
            Ext.Ajax.request({
                url: me.getBackendUrl('routes/' + me.state.editingRoute.id),
                method: 'PUT',
                jsonData: data,
                success: function (resp) {
                    var respData = Ext.decode(resp.responseText);
                    if (respData.success) {
                        Ext.toast({ html: l('Маршрут обновлен'), align: 't', timeout: 2000 });
                        me.loadRoutes();
                        me.switchPanel('routes');
                    } else {
                        Ext.Msg.alert(l('Ошибка'), respData.error || l('Не удалось обновить'));
                    }
                },
                failure: function () { Ext.Msg.alert(l('Ошибка'), l('Ошибка соединения')); }
            });
        } else {
            Ext.Ajax.request({
                url: me.getBackendUrl('routes'),
                method: 'POST',
                jsonData: data,
                success: function (resp) {
                    var respData = Ext.decode(resp.responseText);
                    if (respData.success) {
                        Ext.toast({ html: l('Маршрут создан'), align: 't', timeout: 2500 });
                        me.loadRoutes();
                        me.switchPanel('routes');
                    } else {
                        Ext.Msg.alert(l('Ошибка'), respData.error || l('Не удалось создать'));
                    }
                },
                failure: function () { Ext.Msg.alert(l('Ошибка'), l('Ошибка соединения')); }
            });
        }
        me.state.editingRoute = null;
    },

    cancelRouteEdit: function() {
        this.state.editingRoute = null;
        this.switchPanel('routes');
    },

    deleteRoute: function(routeId) {
        var me = this;
        Ext.Msg.confirm(
            l('Удаление маршрута'),
            l('Вы уверены, что хотите удалить маршрут? Все связанные данные будут удалены.'),
            function (btn) {
                if (btn === 'yes') {
                    Ext.Ajax.request({
                        url: me.getBackendUrl('routes/' + routeId),
                        method: 'DELETE',
                        success: function (resp) {
                            var data = Ext.decode(resp.responseText);
                            if (data.success) {
                                Ext.toast({ html: l('Маршрут удален'), align: 't', timeout: 2000 });
                                me.loadRoutes();
                            } else {
                                Ext.Msg.alert(l('Ошибка'), data.error || l('Не удалось удалить'));
                            }
                        }
                    });
                }
            }
        );
    },

    // ==================== RFID SELECT ====================

    showRfidSelectWindow: function(currentTagId, callback) {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('rfid-tags'),
            method: 'GET',
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) me.state.rfidTags = data.tags || [];

                var win = Ext.create('Store.passenger_transit.view.RfidSelectWindow', {
                    module: me, currentTagId: currentTagId,
                    listeners: {
                        select: function(w, tag) { if (callback) callback(tag); },
                        clear: function() { if (callback) callback(null); },
                        createTag: function(w, tagData) {
                            Ext.Ajax.request({
                                url: me.getBackendUrl('rfid-tags'),
                                method: 'POST',
                                jsonData: tagData,
                                success: function (resp) {
                                    var data = Ext.decode(resp.responseText);
                                    if (data.success) {
                                        Ext.toast({ html: l('RFID метка создана'), align: 't', timeout: 2000 });
                                        me.loadRfidTags();
                                        w.refreshTags();
                                    } else {
                                        Ext.Msg.alert(l('Ошибка'), data.error || l('Не удалось создать'));
                                    }
                                }
                            });
                        }
                    }
                });
                win.show();
            }
        });
    },

    // ==================== МАРШРУТЫ ====================

    loadRoutes: function () {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('routes'),
            method: 'GET',
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    me.state.routes = data.routes || [];
                    me.refreshRouteTree();
                }
            },
            failure: function () { Ext.log('passenger_transit: failed to load routes'); }
        });
    },

    getRouteById: function (routeId) {
        var found = null;
        Ext.each(this.state.routes, function (r) {
            if (r.id == routeId) { found = r; return false; }
        });
        return found;
    },

    refreshRouteTree: function () {
        if (this.routeTree) this.routeTree.loadRoutes(this.state.routes);
    },

    selectRoute: function (routeId) {
        var me = this;
        me.state.selectedRoute = routeId;
        var route = me.getRouteById(routeId);
        if (!route) return;

        me.clearRouteLayers(routeId);
        me.drawRoute(routeId, route.forward_points, route.backward_points);

        if (route.stops && route.stops.length > 0) {
            me.drawRouteStops(routeId, route.stops);
        }

        if (me.memoPanel) me.memoPanel.loadRoute(route);
        if (me.timelinePanel) me.timelinePanel.renderChart(me.getTimeline(routeId));

        me.updateRouteVehiclesGrid(routeId);
        me.drawVehicleMarkers();
    },

    drawRouteStops: function(routeId, stops) {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;

        stops.forEach(function(stop, index) {
            var color = stop.direction === 'forward' ? '#2563eb' : '#dc2626';
            var circle = L.circle([stop.lat, stop.lon], {
                radius: stop.radius || 30,
                color: color, fillColor: color, fillOpacity: 0.25, weight: 3
            }).addTo(map.map);

            var label = L.marker([stop.lat, stop.lon], {
                icon: L.divIcon({
                    className: 'pt-route-stop-label',
                    html: '<div class="pt-route-stop-label-inner" style="background:' + color + '">' +
                          (index + 1) + '</div>',
                    iconSize: [24, 24], iconAnchor: [12, 12]
                })
            }).addTo(map.map);

            if (!me.state.mapLayers.routeStops[routeId]) me.state.mapLayers.routeStops[routeId] = [];
            me.state.mapLayers.routeStops[routeId].push({ circle: circle, label: label });
        });
    },

    drawRoute: function (routeId, forwardPoints, backwardPoints) {
        var map = this.getPilotMap();
        if (!map || !map.map) return;
        this.clearRoutePolylines(routeId);

        if (forwardPoints && forwardPoints.length > 1) {
            var latlngs = forwardPoints.map(function (p) { return [p.lat, p.lon || p.lng]; });
            var line = L.polyline(latlngs, { color: '#2563eb', weight: 4, opacity: 0.85 }).addTo(map.map);
            this.state.mapLayers.routes[routeId + '_forward'] = line;
        }
        if (backwardPoints && backwardPoints.length > 1) {
            var latlngs = backwardPoints.map(function (p) { return [p.lat, p.lon || p.lng]; });
            var line = L.polyline(latlngs, { color: '#dc2626', weight: 4, opacity: 0.85, dashArray: '8, 6' }).addTo(map.map);
            this.state.mapLayers.routes[routeId + '_backward'] = line;
        }
    },

    clearRouteLayers: function(routeId) {
        this.clearRoutePolylines(routeId);
        this.clearRouteStops(routeId);
    },

    clearRoutePolylines: function(routeId) {
        var map = this.getPilotMap();
        if (!map || !map.map) return;
        ['forward', 'backward'].forEach(function (dir) {
            var key = routeId + '_' + dir;
            if (this.state.mapLayers.routes[key]) {
                map.map.removeLayer(this.state.mapLayers.routes[key]);
                delete this.state.mapLayers.routes[key];
            }
        }.bind(this));
    },

    clearRouteStops: function(routeId) {
        var map = this.getPilotMap();
        if (!map || !map.map) return;
        if (this.state.mapLayers.routeStops[routeId]) {
            this.state.mapLayers.routeStops[routeId].forEach(function(item) {
                if (item.circle) map.map.removeLayer(item.circle);
                if (item.label) map.map.removeLayer(item.label);
            });
            delete this.state.mapLayers.routeStops[routeId];
        }
    },

    // ==================== ТС ====================

    getRouteVehicles: function (routeId) {
        var me = this;
        var vehicles = [];
        Ext.Ajax.request({
            url: me.getBackendUrl('vehicles/' + routeId),
            method: 'GET', async: false,
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) vehicles = data.vehicles || [];
            }
        });
        return vehicles;
    },

    bindVehicle: function (routeId, vehicleId, vehicleNumber) {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('vehicles'),
            method: 'POST',
            jsonData: { route_id: routeId, vehicle_id: vehicleId, vehicle_number: vehicleNumber },
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    Ext.toast({ html: l('ТС привязано'), align: 'br', timeout: 2000 });
                    me.loadRoutes();
                    me.drawVehicleMarkers();
                    me.updateRouteVehiclesGrid(routeId);
                }
            }
        });
    },

    unbindVehicle: function (routeId, vehicleId) {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('vehicles'),
            method: 'DELETE',
            jsonData: { route_id: routeId, vehicle_id: vehicleId },
            success: function () {
                me.loadRoutes();
                me.drawVehicleMarkers();
                me.updateRouteVehiclesGrid(routeId);
            }
        });
    },

    getVehicleTrack: function (vehicleId, routeId) {
        var me = this;
        var trackPoints = [];
        var tripsCount = 0;
        Ext.Ajax.request({
            url: me.getBackendUrl('trips/track'),
            method: 'GET',
            params: { vehicle_id: vehicleId, route_id: routeId },
            async: false,
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    trackPoints = data.track || [];
                    tripsCount = data.trips_count || 0;
                }
            }
        });
        return { track: trackPoints, trips_count: tripsCount };
    },

    getTimeline: function (routeId) {
        var me = this;
        var timeline = { hours: [], trips: [] };
        Ext.Ajax.request({
            url: me.getBackendUrl('trips/timeline'),
            method: 'GET',
            params: { route_id: routeId }, async: false,
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) timeline = data.timeline || { hours: [], trips: [] };
            }
        });
        return timeline;
    },

    updateRouteVehiclesGrid: function(routeId) {
        var me = this;
        if (!me.vehiclesGrid) return;
        me.vehiclesGrid.getStore().removeAll();
        if (!routeId) return;

        var boundVehicles = me.getRouteVehicles(routeId);
        if (!boundVehicles || boundVehicles.length === 0) return;

        var gridData = [];
        Ext.each(boundVehicles, function(v) {
            var trackInfo = me.getVehicleTrack(v.vehicle_id, routeId);
            var pilotVeh = me.findPilotVehicle(v.vehicle_id);

            var direction = 'forward';
            if (trackInfo.track && trackInfo.track.length > 1) {
                var lastPoint = trackInfo.track[trackInfo.track.length - 1];
                if (lastPoint.direction) direction = lastPoint.direction;
            }

            gridData.push({
                vehicle_id: v.vehicle_id,
                vehicle_number: v.vehicle_number || (pilotVeh ? pilotVeh.number : 'N/A'),
                direction: direction,
                trips_count: trackInfo.trips_count || 0,
                online: pilotVeh ? pilotVeh.online : false,
                lat: pilotVeh ? pilotVeh.lat : 0,
                lon: pilotVeh ? pilotVeh.lon : 0
            });
        });

        me.vehiclesGrid.getStore().loadData(gridData);
    },

    selectVehicle: function (vehicleId, routeId) {
        var me = this;
        me.state.selectedVehicle = vehicleId;
        var trackInfo = me.getVehicleTrack(vehicleId, routeId);
        var map = me.getPilotMap();
        if (map && map.map && trackInfo.track.length > 0) {
            var bounds = L.latLngBounds(trackInfo.track.map(function(p) { return [p.lat, p.lon]; }));
            map.map.fitBounds(bounds, { padding: [50, 50] });
            return;
        }
        var marker = me.state.mapLayers.vehicles[vehicleId];
        if (marker && map && map.setMapCenter) {
            var ll = marker.getLatLng();
            map.setMapCenter(ll.lat, ll.lng, { zoom: 15 });
        }
    },

    // ---- ТС на маршрутах: иконки с номером маршрута ----

    startVehicleRefresh: function () {
        var me = this;
        if (me.vehicleRefreshTimer) return;
        me.vehicleRefreshTimer = setInterval(function () {
            if (!me.state.isTabActive) return;
            me.loadVehiclesFromPilot(function () {
                me.drawVehicleMarkers();
                me.refreshVehiclePositions();
            });
        }, 30000);
    },

    routeNumberLabel: function (route) {
        if (!route) return '?';
        var num = String(route.route_number || '').trim();
        if (!num) {
            var match = String(route.name || '').match(/\d+[А-Яа-яA-Za-z]?/);
            num = match ? match[0] : String(route.name || '').slice(0, 4);
        }
        return num || '?';
    },

    findPilotVehicle: function (vehicleId) {
        var found = null;
        Ext.each(this.state.pilotVehicles, function (pv) {
            if (String(pv.id) === String(vehicleId)) { found = pv; return false; }
        });
        return found;
    },

    // Привязки по vehicle_id: первая запись (ТС может стоять только на одном маршруте)
    getVehicleBindings: function () {
        var me = this;
        var map = {};
        Ext.each((me.db && me.db.vehicles) || [], function (b) {
            var key = String(b.vehicle_id);
            if (!map[key]) map[key] = b;
        });
        return map;
    },

    drawVehicleMarkers: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return 0;

        var bindings = me.getVehicleBindings();
        var placed = 0;

        Ext.each(me.state.pilotVehicles, function (veh) {
            var binding = bindings[String(veh.id)];
            if (!binding) return;

            var lat = parseFloat(veh.lat);
            var lon = parseFloat(veh.lon);
            if (!lat || !lon) return;

            var route = me.getRouteById(binding.route_id);
            var label = me.routeNumberLabel(route);
            var marker = me.state.mapLayers.vehicles[veh.id];

            if (marker) {
                marker.setLatLng([lat, lon]);
                me.updateVehicleMarkerIcon(marker, label, veh);
            } else {
                marker = L.marker([lat, lon], {
                    icon: me.buildVehicleIcon(label),
                    zIndexOffset: 1000,
                    riseOnHover: true
                }).addTo(map.map);

                marker.bindTooltip(me.vehicleTooltip(veh, label), {
                    direction: 'top', offset: [0, -34], className: 'pt-vehicle-tooltip'
                });
                marker.on('click', function () {
                    me.selectVehicle(veh.id, binding.route_id);
                });

                me.state.mapLayers.vehicles[veh.id] = marker;
            }
            placed++;
        });

        // убираем маркеры ТС, которые больше не привязаны
        Ext.Object.each(me.state.mapLayers.vehicles || {}, function (key, marker) {
            if (!bindings[String(key)]) {
                if (marker && map.map.removeLayer) map.map.removeLayer(marker);
                delete me.state.mapLayers.vehicles[key];
            }
        });

        return placed;
    },

    refreshVehiclePositions: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;
        var bindings = me.getVehicleBindings();
        Ext.each(me.state.pilotVehicles, function (veh) {
            var marker = me.state.mapLayers.vehicles[veh.id];
            if (!marker) return;
            var lat = parseFloat(veh.lat);
            var lon = parseFloat(veh.lon);
            if (!lat || !lon) return;
            marker.setLatLng([lat, lon]);
            var route = me.getRouteById((bindings[String(veh.id)] || {}).route_id);
            marker.setTooltipContent && marker.setTooltipContent(me.vehicleTooltip(veh, me.routeNumberLabel(route)));
        });
    },

    buildVehicleIcon: function (label) {
        return L.divIcon({
            className: 'pt-vehicle-marker',
            html: '<div class="pt-vehicle-marker-body">' +
                      '<div class="pt-vehicle-marker-num">' + Ext.String.htmlEncode(label) + '</div>' +
                  '</div>',
            iconSize: [46, 40],
            iconAnchor: [23, 38]
        });
    },

    updateVehicleMarkerIcon: function (marker, label, veh) {
        marker.setIcon(this.buildVehicleIcon(label));
    },

    vehicleTooltip: function (veh, label) {
        return Ext.String.htmlEncode(String(veh.number || veh.name || '') + ' · маршрут ' + label +
            (veh.online ? '' : ' · не на связи'));
    },

    clearVehicleMarkers: function () {
        var me = this;
        var map = me.getPilotMap();
        if (map && map.map) {
            Ext.Object.each(me.state.mapLayers.vehicles || {}, function (key, marker) {
                if (marker && map.map.removeLayer) map.map.removeLayer(marker);
            });
        }
        me.state.mapLayers.vehicles = {};
    },

    showVehicleBindingDialog: function (routeId) {
        var me = this;
        var route = me.getRouteById(routeId);
        if (!route) return;
        // список ТС берём из PILOT (объекты, заведённые клиенту) — обновляем перед показом
        me.loadVehiclesFromPilot(function () {
            var boundVehicles = me.getRouteVehicles(routeId);
            me.createVehicleBindingWindow(route, boundVehicles);
        });
    },

    createVehicleBindingWindow: function (route, boundVehicles) {
        var me = this;
        var pilotStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'name', 'number', 'group', 'online'],
            data: me.state.pilotVehicles,
            filters: [function (item) {
                return !boundVehicles.some(function (bv) {
                    return String(bv.vehicle_id) === String(item.data.id);
                });
            }]
        });

        var boundStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'vehicle_id', 'vehicle_number'],
            data: boundVehicles.map(function (v) {
                return { id: v.id, vehicle_id: v.vehicle_id, vehicle_number: v.vehicle_number };
            })
        });

        var win = Ext.create('Ext.window.Window', {
            title: l('Привязка ТС к маршруту') + ' - ' + route.name,
            width: 800, height: 500, layout: 'border', modal: true,
            cls: 'pt-vehicle-dialog',
            items: [
                {
                    region: 'west', title: l('Доступные ТС (из PILOT)'), width: 380, split: true, layout: 'fit',
                    items: [{
                        xtype: 'grid', store: pilotStore,
                        emptyText: l('Объекты не загрузились. Нажмите «Диагностика» вверху панели.'),
                        tbar: [
                            {
                                xtype: 'tbtext',
                                text: l('Объектов') + ': ' + ((me.state.pilotVehicles || []).length) +
                                      ' · ' + (me.state.vehiclesSource || '—')
                            },
                            '->',
                            {
                                text: l('Диагностика'), iconCls: 'fa fa-bug',
                                handler: function () { me.showVehiclesDiagnostics(); }
                            }
                        ],
                        columns: [
                            {
                                text: l('ТС'), dataIndex: 'number', flex: 1,
                                renderer: function (v, m, r) {
                                    var online = r.get('online');
                                    m.tdAttr = 'style="background-color:' + (online ? '#dcfce7' : '#fee2e2') + '"';
                                    return v + (online ? ' <span style="color:green">●</span>' : ' <span style="color:red">●</span>');
                                }
                            },
                            { text: l('Группа'), dataIndex: 'group', width: 150 }
                        ],
                        selModel: { selType: 'checkboxmodel' }
                    }]
                },
                {
                    region: 'center', title: l('Привязанные к маршруту'), layout: 'fit',
                    items: [{
                        xtype: 'grid', store: boundStore,
                        columns: [
                            { text: l('ТС'), dataIndex: 'vehicle_number', flex: 1 },
                            { text: l('ID'), dataIndex: 'vehicle_id', width: 100 }
                        ],
                        tbar: [{
                            text: l('Удалить'), iconCls: 'fa fa-trash',
                            handler: function () {
                                var grid = this.up('grid');
                                var sel = grid.getSelectionModel().getSelection();
                                if (sel.length > 0) {
                                    Ext.each(sel, function (r) { me.unbindVehicle(route.id, r.get('vehicle_id')); });
                                    boundStore.remove(sel);
                                }
                            }
                        }]
                    }]
                }
            ],
            buttons: [
                {
                    text: l('Привязать выбранные'), iconCls: 'fa fa-link',
                    handler: function () {
                        var leftGrid = win.down('region[region=west] grid');
                        var sel = leftGrid.getSelectionModel().getSelection();
                        if (sel.length === 0) {
                            Ext.Msg.alert(l('Внимание'), l('Выберите хотя бы одно ТС'));
                            return;
                        }
                        Ext.each(sel, function (r) {
                            me.bindVehicle(route.id, r.get('id'), r.get('number'));
                            pilotStore.remove(r);
                            boundStore.add({
                                id: r.get('id'),
                                vehicle_id: r.get('id'),
                                vehicle_number: r.get('number')
                            });
                        });
                        leftGrid.getSelectionModel().deselectAll();
                    }
                },
                { text: l('Закрыть'), handler: function () { win.close(); } }
            ]
        });
        win.show();
    },

    // ==================== ROUTE EDITOR (ЛИНИЯ МАРШРУТА) ====================

    enableRouteEditMode: function (routeId, direction) {
        var me = this;
        me.state.routeEditMode = true;
        me.state.selectedRoute = routeId;
        me.state.editingRoutePoints = { forward: [], backward: [] };

        var route = me.getRouteById(routeId);
        if (route) {
            if (direction === 'forward' && route.forward_points) {
                me.state.editingRoutePoints.forward = Ext.Array.clone(route.forward_points);
            } else if (direction === 'backward' && route.backward_points) {
                me.state.editingRoutePoints.backward = Ext.Array.clone(route.backward_points);
            }
        }

        var map = me.getPilotMap();
        if (!map || !map.map) {
            Ext.toast({ html: l('Карта недоступна'), align: 't', timeout: 3000 });
            return;
        }

        me._routeEditClickHandler = function (e) {
            if (!me.state.routeEditMode) return;
            var point = {
                lat: e.latlng.lat, lon: e.latlng.lng,
                order_index: me.state.editingRoutePoints[me.state.editDirection || 'forward'].length
            };
            me.state.editingRoutePoints[me.state.editDirection || 'forward'].push(point);
            me.drawEditingPolyline();
        };

        me._routeEditRightClickHandler = function (e) {
            if (!me.state.routeEditMode) return;
            if (e.originalEvent) e.originalEvent.preventDefault();
            me.finishRouteEditing();
        };

        map.map.on('click', me._routeEditClickHandler);
        map.map.on('contextmenu', me._routeEditRightClickHandler);
        me.state.editDirection = direction || 'forward';
        Ext.toast({
            html: l('Кликайте для добавления точек. Правый клик - завершить.'),
            align: 't', timeout: 8000
        });
    },

    drawEditingPolyline: function () {
        var me = this;
        var map = me.getPilotMap();
        if (!map || !map.map) return;

        if (me.state.mapLayers.editingPolyline) map.map.removeLayer(me.state.mapLayers.editingPolyline);
        if (me.state.mapLayers.editingPoints) {
            me.state.mapLayers.editingPoints.forEach(function (m) { map.map.removeLayer(m); });
            me.state.mapLayers.editingPoints = [];
        }

        var direction = me.state.editDirection || 'forward';
        var points = me.state.editingRoutePoints[direction];
        if (points.length === 0) return;

        var latlngs = points.map(function (p) { return [p.lat, p.lon || p.lng]; });
        var color = direction === 'forward' ? '#2563eb' : '#dc2626';

        var polyline = L.polyline(latlngs, {
            color: color, weight: 5, opacity: 0.9,
            dashArray: direction === 'forward' ? null : '8, 6'
        }).addTo(map.map);
        me.state.mapLayers.editingPolyline = polyline;

        points.forEach(function (p) {
            var marker = L.circleMarker([p.lat, p.lon], {
                radius: 6, fillColor: color, color: '#fff', weight: 2, opacity: 1, fillOpacity: 0.9
            }).addTo(map.map);
            me.state.mapLayers.editingPoints.push(marker);
        });
    },

    finishRouteEditing: function () {
        var me = this;
        if (!me.state.routeEditMode) return;
        var routeId = me.state.selectedRoute;
        if (!routeId) return;

        var points = me.state.editingRoutePoints[me.state.editDirection || 'forward'];
        if (points.length < 2) {
            Ext.Msg.alert(l('Ошибка'), l('Маршрут должен содержать минимум 2 точки'));
            return;
        }

        Ext.Msg.confirm(
            l('Сохранение маршрута'),
            l('Добавлено точек: ') + points.length + '. ' + l('Сохранить?'),
            function (btn) {
                if (btn === 'yes') me.saveRoutePoints(routeId, points, me.state.editDirection || 'forward');
                me.disableRouteEditMode();
            }
        );
    },

    disableRouteEditMode: function () {
        var me = this;
        me.state.routeEditMode = false;
        var map = me.getPilotMap();
        if (map && map.map) {
            if (me._routeEditClickHandler) map.map.off('click', me._routeEditClickHandler);
            if (me._routeEditRightClickHandler) map.map.off('contextmenu', me._routeEditRightClickHandler);
        }
        if (me.state.mapLayers.editingPolyline && map && map.map) {
            map.map.removeLayer(me.state.mapLayers.editingPolyline);
            me.state.mapLayers.editingPolyline = null;
        }
        if (me.state.mapLayers.editingPoints && map && map.map) {
            me.state.mapLayers.editingPoints.forEach(function (m) { map.map.removeLayer(m); });
            me.state.mapLayers.editingPoints = [];
        }
    },

    saveRoutePoints: function (routeId, points, direction) {
        var me = this;
        Ext.Ajax.request({
            url: me.getBackendUrl('route-points'),
            method: 'POST',
            jsonData: { route_id: routeId, direction: direction, points: points },
            success: function (resp) {
                var data = Ext.decode(resp.responseText);
                if (data.success) {
                    Ext.toast({ html: l('Маршрут сохранен'), align: 't', timeout: 3000 });
                    me.loadRoutes();
                } else {
                    Ext.Msg.alert(l('Ошибка'), data.error || l('Не удалось сохранить'));
                }
            },
            failure: function () { Ext.Msg.alert(l('Ошибка'), l('Ошибка соединения')); }
        });
    },

    getPilotMap: function () {
        if (window.getActiveTabMapContainer) return getActiveTabMapContainer();
        return window.mapContainer || null;
    }
});


// ============================================================================
// VIEW: RouteTree (ДЕРЕВО МАРШРУТОВ)
// ============================================================================
Ext.define('Store.passenger_transit.view.RouteTree', {
    extend: 'Ext.tree.Panel',
    rootVisible: false,
    useArrows: true,
    cls: 'pt-route-tree',
    title: l('Маршруты'),
    iconCls: 'fa fa-route',

    initComponent: function () {
        var me = this;
        me.store = Ext.create('Ext.data.TreeStore', {
            root: { expanded: true, children: [] }
        });

        me.tbar = [
            {
                text: l('Добавить'), iconCls: 'fa fa-plus',
                handler: function() { if (me.module) me.module.enterAddRouteMode(); },
                scope: me, tooltip: l('Создать новый маршрут')
            },
            {
                text: l('Редакт.'), iconCls: 'fa fa-edit',
                handler: function() {
                    var rec = me.getSelectionModel().getSelection()[0];
                    if (rec && me.module) {
                        var route = me.module.getRouteById(rec.data.route_id);
                        if (route) me.module.editRoute(route);
                    } else {
                        Ext.Msg.alert(l('Внимание'), l('Выберите маршрут'));
                    }
                },
                scope: me, tooltip: l('Редактировать маршрут')
            },
            '-',
            {
                text: l('Удалить'), iconCls: 'fa fa-trash',
                handler: function() {
                    var rec = me.getSelectionModel().getSelection()[0];
                    if (rec && me.module) me.module.deleteRoute(rec.data.route_id);
                    else Ext.Msg.alert(l('Внимание'), l('Выберите маршрут'));
                },
                scope: me, tooltip: l('Удалить маршрут')
            },
            {
                text: l('ТС'), iconCls: 'fa fa-link',
                handler: function() {
                    var rec = me.getSelectionModel().getSelection()[0];
                    if (rec && me.module) me.module.showVehicleBindingDialog(rec.data.route_id);
                    else Ext.Msg.alert(l('Внимание'), l('Выберите маршрут'));
                },
                scope: me, tooltip: l('Привязать ТС')
            }
        ];

        me.columns = [
            {
                xtype: 'treecolumn', text: l('Маршрут'), dataIndex: 'name', flex: 1.5,
                renderer: function(v, m, r) {
                    var num = r.get('route_number');
                    var numHtml = num ? '<span style="color:#2563eb;font-weight:700;margin-right:6px">№' +
                                     Ext.String.htmlEncode(num) + '</span>' : '';
                    return numHtml + Ext.String.htmlEncode(v);
                }
            },
            {
                text: l('Статус'), dataIndex: 'status', width: 70, align: 'center',
                renderer: function(v) {
                    var map = {
                        'active': { text: 'Акт', color: '#16a34a', bg: '#dcfce7' },
                        'project': { text: 'Проект', color: '#f59e0b', bg: '#fef3c7' },
                        'archive': { text: 'Арх', color: '#64748b', bg: '#f1f5f9' }
                    };
                    var s = map[v] || map['project'];
                    return '<span style="background:' + s.bg + ';color:' + s.color +
                           ';padding:2px 6px;border-radius:10px;font-size:10px;font-weight:600">' +
                           s.text + '</span>';
                }
            },
            {
                text: l('Ост.'), dataIndex: 'stop_count', width: 40, align: 'center'
            },
            {
                text: l('ТС'), dataIndex: 'vehicle_count', width: 40, align: 'center'
            }
        ];

        me.listeners = {
            itemclick: me.onRouteClick,
            itemdblclick: me.onRouteDblClick,
            scope: me
        };
        me.callParent(arguments);
    },

    loadRoutes: function (routes) {
        var me = this;
        var children = routes.map(function (r) {
            return {
                text: r.name, name: r.name,
                route_number: r.route_number || '',
                status: r.status || 'project',
                message_type: r.message_type || 'city',
                vehicle_count: r.vehicle_count || 0,
                stop_count: r.stop_count || 0,
                route_id: r.id, leaf: true,
                iconCls: 'fa fa-route'
            };
        });
        me.getRootNode().removeAll();
        me.getRootNode().appendChild(children);
    },

    onRouteClick: function (view, record) {
        if (this.module && record.data.route_id) {
            this.module.selectRoute(record.data.route_id);
        }
    },

    onRouteDblClick: function(view, record) {
        if (this.module && record.data.route_id) {
            var route = this.module.getRouteById(record.data.route_id);
            if (route) this.module.editRoute(route);
        }
    }
});


// ============================================================================
// VIEW: RouteVehiclesGrid (ГРИД ТС МАРШРУТА)
// ============================================================================
Ext.define('Store.passenger_transit.view.RouteVehiclesGrid', {
    extend: 'Ext.grid.Panel',
    cls: 'pt-vehicles-grid',
    title: null,

    initComponent: function () {
        var me = this;

        me.store = Ext.create('Ext.data.Store', {
            fields: [
                { name: 'vehicle_id', type: 'string' },
                { name: 'vehicle_number', type: 'string' },
                { name: 'direction', type: 'string' },
                { name: 'trips_count', type: 'int' },
                { name: 'online', type: 'boolean' },
                { name: 'lat', type: 'float' },
                { name: 'lon', type: 'float' }
            ]
        });

        me.columns = [
            {
                text: l('Госномер'), dataIndex: 'vehicle_number', flex: 1.2,
                renderer: function(value, meta, record) {
                    var online = record.get('online');
                    var color = online ? '#16a34a' : '#94a3b8';
                    var dot = online
                        ? '<span style="color:#16a34a;font-size:10px">●</span> '
                        : '<span style="color:#cbd5e1;font-size:10px">●</span> ';
                    return '<span style="font-weight:600;color:' + color + '">' + dot + Ext.String.htmlEncode(value || 'N/A') + '</span>';
                }
            },
            {
                text: l('Направление'), dataIndex: 'direction', width: 70, align: 'center', sortable: true,
                renderer: function(value) {
                    if (value === 'forward') {
                        return '<div class="pt-direction-badge pt-direction-forward" title="' + l('Прямое') + '">' +
                               '<i class="fa fa-long-arrow-right"></i></div>';
                    } else if (value === 'backward') {
                        return '<div class="pt-direction-badge pt-direction-backward" title="' + l('Обратное') + '">' +
                               '<i class="fa fa-long-arrow-left"></i></div>';
                    }
                    return '<span style="color:#94a3b8">—</span>';
                }
            },
            {
                text: l('Рейсов'), dataIndex: 'trips_count', width: 65, align: 'center', sortable: true,
                renderer: function(value) {
                    var num = parseInt(value) || 0;
                    var color = num > 5 ? '#16a34a' : (num > 0 ? '#f59e0b' : '#cbd5e1');
                    return '<span style="font-weight:700;color:' + color + '">' + num + '</span>';
                }
            }
        ];

        me.emptyText = '<div class="pt-vehicles-empty">' +
                       '<i class="fa fa-bus" style="font-size:32px;color:#cbd5e1"></i>' +
                       '<div style="margin-top:8px;color:#94a3b8;font-size:12px">' +
                       l('Выберите маршрут для просмотра ТС') +
                       '</div></div>';

        me.viewConfig = {
            stripeRows: true,
            getRowClass: function(record) {
                return record.get('online') ? 'pt-vehicle-row-online' : 'pt-vehicle-row-offline';
            }
        };

        me.listeners = {
            itemclick: function(view, record) {
                if (me.module && me.module.state.selectedRoute) {
                    me.module.selectVehicle(record.get('vehicle_id'), me.module.state.selectedRoute);
                }
            },
            scope: me
        };

        me.selModel = Ext.create('Ext.selection.RowModel', { mode: 'SINGLE' });
        me.callParent(arguments);
    }
});


// ============================================================================
// НОВОЕ: VIEW: RouteEditPanel (ПАНЕЛЬ РЕДАКТИРОВАНИЯ МАРШРУТА)
// ============================================================================
Ext.define('Store.passenger_transit.view.RouteEditPanel', {
    extend: 'Ext.panel.Panel',
    cls: 'pt-route-edit-panel',
    layout: 'fit',
    autoScroll: true,

    initComponent: function () {
        var me = this;

        me.currentMode = 'create';
        me.currentRouteId = null;

        var statusOptions = [
            { value: 'active', label: l('Активный'), icon: 'fa-check-circle', color: '#16a34a' },
            { value: 'project', label: l('Проект'), icon: 'fa-pencil', color: '#f59e0b' },
            { value: 'archive', label: l('Архив'), icon: 'fa-archive', color: '#64748b' }
        ];

        var messageTypeOptions = [
            { value: 'city', label: l('Городской'), icon: 'fa-building' },
            { value: 'suburban', label: l('Пригородный'), icon: 'fa-tree' },
            { value: 'intercity', label: l('Междугородний'), icon: 'fa-road' }
        ];

        me.items = [{
            xtype: 'form',
            itemId: 'routeForm',
            bodyPadding: 12,
            border: false,
            autoScroll: true,
            defaults: {
                anchor: '100%',
                msgTarget: 'side',
                labelWidth: 130
            },
            items: [
                // Заголовок
                {
                    xtype: 'container',
                    cls: 'pt-route-edit-header',
                    itemId: 'headerContainer',
                    html: '<div class="pt-route-edit-header-inner">' +
                          '<i class="fa fa-plus-circle"></i> ' +
                          '<span>' + l('Новый маршрут') + '</span>' +
                          '</div>'
                },

                // ОСНОВНАЯ ИНФОРМАЦИЯ
                {
                    xtype: 'fieldset',
                    title: l('Основная информация'),
                    cls: 'pt-fieldset-primary',
                    defaults: { anchor: '100%', labelWidth: 130 },
                    items: [
                        {
                            xtype: 'textfield',
                            name: 'route_number',
                            itemId: 'routeNumber',
                            fieldLabel: l('Номер маршрута') + ':',
                            emptyText: l('Например: 1, 15А, 102'),
                            maxLength: 20,
                            allowBlank: false,
                            listeners: {
                                afterrender: function(field) {
                                    setTimeout(function() { field.focus(true, 100); }, 100);
                                }
                            }
                        },
                        {
                            xtype: 'textfield',
                            name: 'name',
                            itemId: 'routeName',
                            fieldLabel: l('Название') + ':',
                            emptyText: l('Например: Автозаводская'),
                            maxLength: 100,
                            allowBlank: false
                        }
                    ]
                },

                // ТЕХНИЧЕСКИЕ ПАРАМЕТРЫ
                {
                    xtype: 'fieldset',
                    title: l('Технические параметры'),
                    cls: 'pt-fieldset-tech',
                    defaults: { anchor: '100%', labelWidth: 130 },
                    items: [
                        {
                            xtype: 'numberfield',
                            name: 'distance_km',
                            itemId: 'routeDistance',
                            fieldLabel: l('Протяженность') + ':',
                            emptyText: '0.0',
                            minValue: 0,
                            maxValue: 10000,
                            decimalPrecision: 2,
                            step: 0.1
                        },
                        {
                            xtype: 'numberfield',
                            name: 'vehicle_service_years',
                            itemId: 'routeServiceYears',
                            fieldLabel: l('Срок эксплуатации ТС') + ':',
                            emptyText: '0',
                            minValue: 0,
                            maxValue: 50,
                            step: 1
                        },
                        {
                            xtype: 'combobox',
                            name: 'eco_class',
                            itemId: 'routeEcoClass',
                            fieldLabel: l('Экологический класс') + ':',
                            emptyText: l('Выберите класс'),
                            editable: false,
                            store: Ext.create('Ext.data.Store', {
                                fields: ['value', 'label'],
                                data: [
                                    { value: 'euro0', label: 'Евро-0' },
                                    { value: 'euro1', label: 'Евро-1' },
                                    { value: 'euro2', label: 'Евро-2' },
                                    { value: 'euro3', label: 'Евро-3' },
                                    { value: 'euro4', label: 'Евро-4' },
                                    { value: 'euro5', label: 'Евро-5' },
                                    { value: 'euro6', label: 'Евро-6' },
                                    { value: 'electric', label: l('Электробус') }
                                ]
                            }),
                            displayField: 'label',
                            valueField: 'value',
                            queryMode: 'local'
                        }
                    ]
                },

                // ОБОРУДОВАНИЕ (Toggle-переключатели)
                {
                    xtype: 'fieldset',
                    title: l('Оборудование'),
                    cls: 'pt-fieldset-equipment',
                    defaults: { anchor: '100%' },
                    items: [
                        {
                            xtype: 'container',
                            cls: 'pt-toggle-row',
                            layout: 'hbox',
                            items: [
                                { xtype: 'label', cls: 'pt-toggle-label', text: l('Кондиционер'), width: 180 },
                                {
                                    xtype: 'checkbox',
                                    name: 'has_ac',
                                    itemId: 'routeHasAc',
                                    cls: 'pt-toggle-switch',
                                    inputValue: 1,
                                    uncheckedValue: 0
                                }
                            ]
                        },
                        {
                            xtype: 'container',
                            cls: 'pt-toggle-row',
                            layout: 'hbox',
                            items: [
                                { xtype: 'label', cls: 'pt-toggle-label', text: l('Оборудование для инвалидов'), width: 180 },
                                {
                                    xtype: 'checkbox',
                                    name: 'has_disabled_equipment',
                                    itemId: 'routeHasDisabled',
                                    cls: 'pt-toggle-switch',
                                    inputValue: 1,
                                    uncheckedValue: 0
                                }
                            ]
                        },
                        {
                            xtype: 'container',
                            cls: 'pt-toggle-row',
                            layout: 'hbox',
                            items: [
                                { xtype: 'label', cls: 'pt-toggle-label', text: l('Видеонаблюдение'), width: 180 },
                                {
                                    xtype: 'checkbox',
                                    name: 'has_video',
                                    itemId: 'routeHasVideo',
                                    cls: 'pt-toggle-switch',
                                    inputValue: 1,
                                    uncheckedValue: 0
                                }
                            ]
                        }
                    ]
                },

                // СТАТУС И ВИД СООБЩЕНИЯ
                {
                    xtype: 'fieldset',
                    title: l('Классификация'),
                    cls: 'pt-fieldset-classification',
                    defaults: { anchor: '100%', labelWidth: 130 },
                    items: [
                        {
                            xtype: 'combobox',
                            name: 'status',
                            itemId: 'routeStatus',
                            fieldLabel: l('Статус') + ':',
                            editable: false,
                            value: 'project',
                            store: Ext.create('Ext.data.Store', {
                                fields: ['value', 'label', 'icon', 'color'],
                                data: statusOptions
                            }),
                            displayField: 'label',
                            valueField: 'value',
                            queryMode: 'local',
                            tpl: Ext.create('Ext.XTemplate',
                                '<tpl for=".">',
                                '<div class="x-boundlist-item">',
                                '<i class="fa {icon}" style="color:{color};margin-right:6px"></i>',
                                '<span style="color:{color};font-weight:600">{label}</span>',
                                '</div>',
                                '</tpl>'
                            ),
                            displayTpl: Ext.create('Ext.XTemplate',
                                '<tpl for=".">',
                                '<i class="fa {icon}" style="color:{color};margin-right:4px"></i>',
                                '{label}',
                                '</tpl>'
                            )
                        },
                        {
                            xtype: 'combobox',
                            name: 'message_type',
                            itemId: 'routeMessageType',
                            fieldLabel: l('Вид сообщения') + ':',
                            editable: false,
                            value: 'city',
                            store: Ext.create('Ext.data.Store', {
                                fields: ['value', 'label', 'icon'],
                                data: messageTypeOptions
                            }),
                            displayField: 'label',
                            valueField: 'value',
                            queryMode: 'local',
                            tpl: Ext.create('Ext.XTemplate',
                                '<tpl for=".">',
                                '<div class="x-boundlist-item">',
                                '<i class="fa {icon}" style="color:#2563eb;margin-right:6px"></i>',
                                '<span style="font-weight:600">{label}</span>',
                                '</div>',
                                '</tpl>'
                            ),
                            displayTpl: Ext.create('Ext.XTemplate',
                                '<tpl for=".">',
                                '<i class="fa {icon}" style="color:#2563eb;margin-right:4px"></i>',
                                '{label}',
                                '</tpl>'
                            )
                        }
                    ]
                },

                // КНОПКИ ДЕЙСТВИЙ
                {
                    xtype: 'container',
                    cls: 'pt-route-edit-actions',
                    layout: 'hbox',
                    margin: '12 0 0 0',
                    defaults: { flex: 1, margin: '0 4 0 0' },
                    items: [
                        {
                            xtype: 'button',
                            text: l('Сохранить'),
                            iconCls: 'fa fa-check',
                            cls: 'pt-btn-primary pt-btn-save',
                            handler: function() { me.onSaveClick(); }
                        },
                        {
                            xtype: 'button',
                            text: l('Отмена'),
                            iconCls: 'fa fa-times',
                            cls: 'pt-btn-cancel',
                            handler: function() {
                                if (me.module) me.module.cancelRouteEdit();
                            }
                        }
                    ]
                }
            ]
        }];

        me.callParent(arguments);
    },

    setMode: function(mode) {
        var me = this;
        me.currentMode = mode;
        var header = me.down('#headerContainer');
        if (header) {
            var icon = mode === 'create' ? 'fa-plus-circle' : 'fa-edit';
            var title = mode === 'create' ? l('Новый маршрут') : l('Редактирование маршрута');
            header.update('<div class="pt-route-edit-header-inner pt-mode-' + mode + '">' +
                          '<i class="fa ' + icon + '"></i> ' +
                          '<span>' + title + '</span>' +
                          '</div>');
        }
    },

    resetForm: function() {
        var me = this;
        var form = me.down('#routeForm');
        if (form) {
            form.getForm().reset();
            me.down('#routeStatus').setValue('project');
            me.down('#routeMessageType').setValue('city');
            me.down('#routeHasAc').setValue(false);
            me.down('#routeHasDisabled').setValue(false);
            me.down('#routeHasVideo').setValue(false);
        }
        me.currentRouteId = null;
    },

    loadRouteData: function(route) {
        var me = this;
        var form = me.down('#routeForm');
        if (form) {
            form.getForm().setValues({
                route_number: route.route_number || '',
                name: route.name || '',
                distance_km: route.distance_km || null,
                vehicle_service_years: route.vehicle_service_years || null,
                eco_class: route.eco_class || '',
                has_ac: route.has_ac ? 1 : 0,
                has_disabled_equipment: route.has_disabled_equipment ? 1 : 0,
                has_video: route.has_video ? 1 : 0,
                status: route.status || 'project',
                message_type: route.message_type || 'city'
            });
        }
        me.currentRouteId = route.id;
    },

    onSaveClick: function() {
        var me = this;
        var form = me.down('#routeForm').getForm();

        if (!form.isValid()) {
            Ext.toast({ html: l('Заполните все обязательные поля'), align: 't', timeout: 2500 });
            return;
        }

        var values = form.getValues();
        var name = String(values.name || '').trim();
        var route_number = String(values.route_number || '').trim();

        if (name.length < 2) {
            Ext.Msg.alert(l('Ошибка'), l('Название должно содержать минимум 2 символа'));
            return;
        }
        if (route_number.length < 1) {
            Ext.Msg.alert(l('Ошибка'), l('Укажите номер маршрута'));
            return;
        }

        var data = {
            name: name,
            route_number: route_number,
            distance_km: values.distance_km ? parseFloat(values.distance_km) : null,
            vehicle_service_years: values.vehicle_service_years ? parseInt(values.vehicle_service_years) : null,
            eco_class: values.eco_class || null,
            has_ac: values.has_ac === '1' || values.has_ac === 1 || values.has_ac === true,
            has_disabled_equipment: values.has_disabled_equipment === '1' || values.has_disabled_equipment === 1 || values.has_disabled_equipment === true,
            has_video: values.has_video === '1' || values.has_video === 1 || values.has_video === true,
            status: values.status || 'project',
            message_type: values.message_type || 'city'
        };

        if (me.module) {
            me.module.saveRouteFromPanel(data);
        }
    }
});


// ============================================================================
// VIEW: StopsCatalogPanel (СПРАВОЧНИК ОСТАНОВОК)
// ============================================================================
Ext.define('Store.passenger_transit.view.StopsCatalogPanel', {
    extend: 'Ext.grid.Panel',
    cls: 'pt-stops-catalog-panel',
    title: l('Справочник остановок'),
    iconCls: 'fa fa-map-marker',

    initComponent: function () {
        var me = this;

        me.store = Ext.create('Ext.data.Store', {
            fields: ['id', 'name', 'identifier', 'description', 'lat', 'lon', 'radius', 'rfid_tag_id', 'rfid_code', 'rfid_name']
        });

        me.tbar = [
            {
                text: l('Добавить остановку'),
                iconCls: 'fa fa-plus',
                cls: 'pt-btn-add-stop',
                handler: function() { if (me.module) me.module.enterAddStopMode(); },
                tooltip: l('Создать новую остановку')
            },
            '-',
            {
                text: l('Удалить'),
                iconCls: 'fa fa-trash',
                handler: function() {
                    var sel = me.getSelectionModel().getSelection();
                    if (sel.length === 0) {
                        Ext.Msg.alert(l('Внимание'), l('Выберите остановку'));
                        return;
                    }
                    if (me.module) me.module.deleteStopFromCatalog(sel[0].get('id'));
                }
            },
            '->',
            {
                xtype: 'textfield',
                emptyText: l('Поиск...'),
                width: 150,
                enableKeyEvents: true,
                listeners: {
                    keyup: function(f) {
                        me.store.clearFilter();
                        var val = f.getValue().toLowerCase();
                        if (val) {
                            me.store.filterBy(function(r) {
                                return (r.get('name') || '').toLowerCase().indexOf(val) !== -1 ||
                                       (r.get('identifier') || '').toLowerCase().indexOf(val) !== -1 ||
                                       (r.get('rfid_code') || '').toLowerCase().indexOf(val) !== -1;
                            });
                        }
                    }
                }
            }
        ];

        me.columns = [
            {
                text: l('Название'), dataIndex: 'name', flex: 1.5,
                renderer: function(v, m, r) {
                    var id = r.get('identifier');
                    var idHtml = id ? '<div style="color:#94a3b8;font-size:10px;font-weight:400">ID: ' + Ext.String.htmlEncode(id) + '</div>' : '';
                    return '<span style="font-weight:600"><i class="fa fa-map-marker" style="color:#f59e0b;margin-right:4px"></i>' +
                           Ext.String.htmlEncode(v) + '</span>' + idHtml;
                }
            },
            {
                text: 'RFID', dataIndex: 'rfid_code', width: 70, align: 'center',
                renderer: function(v) {
                    if (!v) return '<span style="color:#cbd5e1">—</span>';
                    return '<span style="color:#7c3aed;font-weight:600;font-size:11px" title="' + Ext.String.htmlEncode(v) + '">' +
                           '<i class="fa fa-microchip"></i> ' + Ext.String.htmlEncode(v.substring(0, 6)) +
                           (v.length > 6 ? '..' : '') + '</span>';
                }
            },
            {
                text: l('R'), dataIndex: 'radius', width: 50, align: 'center',
                renderer: function(v) {
                    return '<span style="color:#64748b;font-size:11px">' + (v || 30) + '</span>';
                }
            },
            {
                text: '', dataIndex: 'id', width: 80, align: 'center', sortable: false, menuDisabled: true,
                renderer: function(value) {
                    return '<div class="pt-stop-actions-cell">' +
                           '<button class="pt-btn-focus-stop" data-stop-id="' + value + '" title="' + l('Показать на карте') + '">' +
                           '<i class="fa fa-crosshairs"></i></button>' +
                           '<button class="pt-btn-edit-stop" data-stop-id="' + value + '" title="' + l('Редактировать') + '">' +
                           '<i class="fa fa-edit"></i></button>' +
                           '</div>';
                }
            }
        ];

        me.emptyText = '<div class="pt-stops-empty">' +
                       '<i class="fa fa-map-marker" style="font-size:32px;color:#cbd5e1"></i>' +
                       '<div style="margin-top:8px;color:#94a3b8;font-size:12px">' +
                       l('Справочник пуст') +
                       '</div></div>';

        me.listeners = {
            itemclick: function(view, record) {
                if (me.module) {
                    var stop = me.module.state.stopsCatalog.find(function(s) { return s.id === record.get('id'); });
                    if (stop) me.module.focusOnStop(stop);
                }
            },
            cellclick: function(view, cell, cellIndex, record, row, rowIndex, e) {
                var target = e.target;
                if (!target) return;

                var stopId = parseInt(target.getAttribute('data-stop-id') ||
                                     (target.parentElement && target.parentElement.getAttribute('data-stop-id')));
                if (!stopId) return;

                var stop = me.module.state.stopsCatalog.find(function(s) { return s.id === stopId; });
                if (!stop) return;

                if (target.classList.contains('pt-btn-focus-stop') ||
                    (target.parentElement && target.parentElement.classList.contains('pt-btn-focus-stop'))) {
                    me.module.focusOnStop(stop);
                    return;
                }

                if (target.classList.contains('pt-btn-edit-stop') ||
                    (target.parentElement && target.parentElement.classList.contains('pt-btn-edit-stop'))) {
                    me.module.editCatalogStop(stop);
                    return;
                }
            }
        };

        me.callParent(arguments);
    },

    loadStops: function(stops) {
        this.getStore().loadData(stops);
    }
});


// ============================================================================
// VIEW: StopEditPanel (ПАНЕЛЬ РЕДАКТИРОВАНИЯ ОСТАНОВКИ)
// ============================================================================
Ext.define('Store.passenger_transit.view.StopEditPanel', {
    extend: 'Ext.panel.Panel',
    cls: 'pt-stop-edit-panel',
    layout: 'fit',
    autoScroll: true,

    initComponent: function () {
        var me = this;

        me.currentMode = 'create';
        me.currentStopId = null;
        me.selectedRfidTag = null;

        me.items = [{
            xtype: 'form',
            itemId: 'stopForm',
            bodyPadding: 12,
            border: false,
            autoScroll: true,
            defaults: { anchor: '100%', msgTarget: 'side', labelWidth: 95 },
            items: [
                {
                    xtype: 'container',
                    cls: 'pt-stop-edit-header',
                    itemId: 'headerContainer',
                    html: '<div class="pt-stop-edit-header-inner">' +
                          '<i class="fa fa-plus-circle"></i> ' +
                          '<span>' + l('Новая остановка') + '</span>' +
                          '</div>'
                },
                {
                    xtype: 'textfield',
                    name: 'name', itemId: 'stopName',
                    fieldLabel: l('Название') + ':',
                    emptyText: l('Например: пл. Ленина'),
                    allowBlank: false, minLength: 2, maxLength: 100
                },
                {
                    xtype: 'textfield',
                    name: 'identifier', itemId: 'stopIdentifier',
                    fieldLabel: l('Идентификатор') + ':',
                    emptyText: l('Уникальный код остановки'),
                    maxLength: 50
                },
                {
                    xtype: 'textarea',
                    name: 'description', itemId: 'stopDescription',
                    fieldLabel: l('Описание') + ':',
                    emptyText: l('Необязательное описание'),
                    maxLength: 255, height: 55,
                    grow: true, growMin: 40, growMax: 100
                },
                {
                    xtype: 'fieldcontainer',
                    fieldLabel: l('Координаты') + ':',
                    layout: 'hbox',
                    defaults: { flex: 1, labelWidth: 25, decimalPrecision: 6, allowDecimals: true, allowBlank: false },
                    items: [
                        {
                            xtype: 'numberfield', name: 'lat', itemId: 'stopLat',
                            fieldLabel: l('Шир'), value: null,
                            minValue: -90, maxValue: 90,
                            readOnly: true, cls: 'pt-readonly-field'
                        },
                        {
                            xtype: 'numberfield', name: 'lon', itemId: 'stopLon',
                            fieldLabel: l('Дол'), value: null,
                            margin: '0 0 0 6', minValue: -180, maxValue: 180,
                            readOnly: true, cls: 'pt-readonly-field'
                        }
                    ]
                },
                {
                    xtype: 'container',
                    cls: 'pt-coords-hint',
                    html: '<i class="fa fa-info-circle"></i> ' +
                          l('Перетаскивайте маркеры на карте для изменения координат и радиуса')
                },
                {
                    xtype: 'numberfield',
                    name: 'radius', itemId: 'stopRadius',
                    fieldLabel: l('Радиус (м)') + ':',
                    value: 30, minValue: 5, maxValue: 5000, step: 5,
                    listeners: {
                        change: function(field, newValue) {
                            if (me.module && me.module.state.mapLayers.editingStopZone) {
                                me.module.state.mapLayers.editingStopZone.circle.setRadius(newValue);
                                me.module._updateEditingZoneMarkers();
                            }
                        }
                    }
                },
                {
                    xtype: 'container',
                    cls: 'pt-rfid-selector',
                    itemId: 'rfidSelector',
                    layout: 'hbox',
                    fieldLabel: l('RFID метка') + ':',
                    labelWidth: 95,
                    items: [
                        {
                            xtype: 'displayfield', itemId: 'rfidDisplay',
                            flex: 1, cls: 'pt-rfid-display',
                            value: '<span class="pt-rfid-empty">' + l('Не выбрана') + '</span>'
                        },
                        {
                            xtype: 'button', itemId: 'rfidSelectBtn',
                            iconCls: 'fa fa-microchip', cls: 'pt-btn-rfid-select',
                            tooltip: l('Выбрать RFID метку'),
                            handler: function() { me.onSelectRfidClick(); }
                        },
                        {
                            xtype: 'button', itemId: 'rfidClearBtn',
                            iconCls: 'fa fa-times', cls: 'pt-btn-rfid-clear',
                            tooltip: l('Очистить выбор'), hidden: true,
                            handler: function() { me.clearRfidSelection(); }
                        }
                    ]
                },
                {
                    xtype: 'container',
                    cls: 'pt-stop-edit-actions',
                    layout: 'hbox',
                    margin: '12 0 0 0',
                    defaults: { flex: 1, margin: '0 4 0 0' },
                    items: [
                        {
                            xtype: 'button',
                            text: l('Сохранить'), iconCls: 'fa fa-check',
                            cls: 'pt-btn-primary pt-btn-save',
                            handler: function() { me.onSaveClick(); }
                        },
                        {
                            xtype: 'button',
                            text: l('Отмена'), iconCls: 'fa fa-times',
                            cls: 'pt-btn-cancel',
                            handler: function() {
                                if (me.module) me.module.cancelStopEdit();
                            }
                        }
                    ]
                }
            ]
        }];

        me.callParent(arguments);
    },

    setMode: function(mode) {
        var me = this;
        me.currentMode = mode;
        var header = me.down('#headerContainer');
        if (header) {
            var icon = mode === 'create' ? 'fa-plus-circle' : 'fa-edit';
            var title = mode === 'create' ? l('Новая остановка') : l('Редактирование остановки');
            header.update('<div class="pt-stop-edit-header-inner pt-mode-' + mode + '">' +
                          '<i class="fa ' + icon + '"></i> ' +
                          '<span>' + title + '</span>' +
                          '</div>');
        }
    },

    resetForm: function() {
        var me = this;
        var form = me.down('#stopForm');
        if (form) {
            form.getForm().reset();
            me.down('#stopRadius').setValue(30);
        }
        me.clearRfidSelection();
        me.currentStopId = null;
    },

    loadStopData: function(stop) {
        var me = this;
        var form = me.down('#stopForm');
        if (form) {
            form.getForm().setValues({
                name: stop.name || '',
                identifier: stop.identifier || '',
                description: stop.description || '',
                lat: stop.lat,
                lon: stop.lon,
                radius: stop.radius || 30
            });
        }
        me.currentStopId = stop.id;

        if (stop.rfid_tag_id) {
            me.selectedRfidTag = {
                id: stop.rfid_tag_id,
                code: stop.rfid_code || '',
                name: stop.rfid_name || ''
            };
            me.updateRfidDisplay();
        } else {
            me.clearRfidSelection();
        }
    },

    setCoords: function(lat, lon) {
        this.down('#stopLat').setValue(parseFloat(lat.toFixed(6)));
        this.down('#stopLon').setValue(parseFloat(lon.toFixed(6)));
    },

    setRadius: function(radius) {
        this.down('#stopRadius').setValue(radius);
    },

    onSelectRfidClick: function() {
        var me = this;
        if (!me.module) return;

        me.module.showRfidSelectWindow(
            me.selectedRfidTag ? me.selectedRfidTag.id : null,
            function(tag) {
                if (tag) {
                    me.selectedRfidTag = tag;
                    me.updateRfidDisplay();
                }
            }
        );
    },

    clearRfidSelection: function() {
        this.selectedRfidTag = null;
        this.updateRfidDisplay();
    },

    updateRfidDisplay: function() {
        var me = this;
        var display = me.down('#rfidDisplay');
        var clearBtn = me.down('#rfidClearBtn');

        if (!display) return;

        if (me.selectedRfidTag) {
            var tag = me.selectedRfidTag;
            var namePart = tag.name ? ' — ' + Ext.String.htmlEncode(tag.name) : '';
            display.setValue(
                '<span class="pt-rfid-selected">' +
                '<i class="fa fa-microchip"></i> ' +
                '<b>' + Ext.String.htmlEncode(tag.code) + '</b>' +
                namePart +
                '</span>'
            );
            if (clearBtn) clearBtn.show();
        } else {
            display.setValue('<span class="pt-rfid-empty">' + l('Не выбрана') + '</span>');
            if (clearBtn) clearBtn.hide();
        }
    },

    onSaveClick: function() {
        var me = this;
        var form = me.down('#stopForm').getForm();

        if (!form.isValid()) {
            Ext.toast({ html: l('Заполните все обязательные поля'), align: 't', timeout: 2500 });
            return;
        }

        var values = form.getValues();
        var name = String(values.name).trim();
        if (name.length < 2) {
            Ext.Msg.alert(l('Ошибка'), l('Название должно содержать минимум 2 символа'));
            return;
        }

        var lat = parseFloat(values.lat);
        var lon = parseFloat(values.lon);
        if (isNaN(lat) || isNaN(lon)) {
            Ext.Msg.alert(l('Ошибка'), l('Укажите координаты'));
            return;
        }

        var data = {
            name: name,
            identifier: values.identifier ? String(values.identifier).trim() : null,
            description: values.description ? String(values.description).trim() : null,
            lat: lat, lon: lon,
            radius: parseInt(values.radius) || 30,
            rfid_tag_id: me.selectedRfidTag ? me.selectedRfidTag.id : null
        };

        if (me.module) me.module.saveStopFromPanel(data);
    }
});


// ============================================================================
// VIEW: RfidSelectWindow
// ============================================================================
Ext.define('Store.passenger_transit.view.RfidSelectWindow', {
    extend: 'Ext.window.Window',
    alias: 'widget.pt-rfidselectwindow',
    cls: 'pt-rfid-select-window',
    modal: true,
    width: 650, height: 480,
    layout: 'border',
    closable: true, resizable: true,
    closeAction: 'destroy',
    title: '<i class="fa fa-microchip"></i> ' + l('Выбор RFID метки'),

    initComponent: function () {
        var me = this;

        me.tagStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'code', 'name', 'description'],
            data: me.module ? me.module.state.rfidTags : []
        });

        me.items = [
            {
                region: 'center',
                xtype: 'grid', itemId: 'tagsGrid',
                store: me.tagStore,
                selModel: { selType: 'rowmodel', mode: 'SINGLE' },
                columns: [
                    {
                        text: l('Код метки'), dataIndex: 'code', flex: 1.2,
                        renderer: function(v) {
                            return '<span style="font-weight:700;color:#7c3aed;font-family:monospace">' +
                                   '<i class="fa fa-microchip" style="margin-right:4px"></i>' +
                                   Ext.String.htmlEncode(v) + '</span>';
                        }
                    },
                    { text: l('Название'), dataIndex: 'name', flex: 1 },
                    {
                        text: l('Описание'), dataIndex: 'description', flex: 1.2,
                        renderer: function(v) {
                            return '<span style="color:#64748b;font-size:12px">' + Ext.String.htmlEncode(v || '') + '</span>';
                        }
                    }
                ],
                tbar: [
                    {
                        xtype: 'textfield', itemId: 'searchField',
                        emptyText: l('Поиск...'), width: 220,
                        enableKeyEvents: true,
                        listeners: { keyup: function(f) { me.filterTags(f.getValue()); } }
                    },
                    '->',
                    { text: l('Обновить'), iconCls: 'fa fa-refresh', handler: function() { me.refreshTags(); } }
                ],
                listeners: { select: function(grid, record) { me.selectedTag = record.data; } }
            },
            {
                region: 'south', height: 140,
                split: true, collapsible: true,
                title: l('Создать новую метку'),
                titleCollapse: true, bodyPadding: 10,
                defaults: { anchor: '100%', labelWidth: 90 },
                items: [
                    { xtype: 'textfield', itemId: 'newCode', fieldLabel: l('Код') + ':', emptyText: l('Уникальный код'), allowBlank: false },
                    { xtype: 'textfield', itemId: 'newName', fieldLabel: l('Название') + ':', emptyText: l('Например: Метка №1') },
                    {
                        xtype: 'button', text: l('Создать метку'), iconCls: 'fa fa-plus',
                        cls: 'pt-btn-primary',
                        handler: function() { me.onCreateTagClick(); }
                    }
                ]
            }
        ];

        me.buttons = [
            {
                text: l('Выбрать'), iconCls: 'fa fa-check', cls: 'pt-btn-primary',
                handler: function() {
                    if (me.selectedTag) {
                        me.fireEvent('select', me, me.selectedTag);
                        me.close();
                    } else {
                        Ext.Msg.alert(l('Внимание'), l('Выберите метку из списка'));
                    }
                }
            },
            {
                text: l('Без метки'), iconCls: 'fa fa-ban',
                handler: function() { me.fireEvent('clear', me); me.close(); }
            },
            {
                text: l('Отмена'), iconCls: 'fa fa-times',
                handler: function() { me.close(); }
            }
        ];

        if (me.currentTagId) {
            me.on('afterrender', function() {
                var grid = me.down('#tagsGrid');
                var idx = me.tagStore.find('id', me.currentTagId);
                if (idx !== -1) grid.getSelectionModel().select(idx);
            });
        }

        me.callParent(arguments);
    },

    filterTags: function(searchText) {
        var me = this;
        me.tagStore.clearFilter();
        if (searchText && searchText.trim()) {
            var val = searchText.toLowerCase();
            me.tagStore.filterBy(function(r) {
                return (r.get('code') || '').toLowerCase().indexOf(val) !== -1 ||
                       (r.get('name') || '').toLowerCase().indexOf(val) !== -1 ||
                       (r.get('description') || '').toLowerCase().indexOf(val) !== -1;
            });
        }
    },

    refreshTags: function() {
        var me = this;
        if (me.module) {
            Ext.Ajax.request({
                url: me.module.getBackendUrl('rfid-tags'),
                method: 'GET',
                success: function (resp) {
                    var data = Ext.decode(resp.responseText);
                    if (data.success) {
                        me.module.state.rfidTags = data.tags || [];
                        me.tagStore.loadData(data.tags || []);
                    }
                }
            });
        }
    },

    onCreateTagClick: function() {
        var me = this;
        var code = me.down('#newCode').getValue();
        var name = me.down('#newName').getValue();

        if (!code || String(code).trim().length < 2) {
            Ext.Msg.alert(l('Ошибка'), l('Укажите код метки (минимум 2 символа)'));
            return;
        }

        me.fireEvent('createTag', me, {
            code: String(code).trim(),
            name: name ? String(name).trim() : null
        });

        me.down('#newCode').setValue('');
        me.down('#newName').setValue('');
    }
});


// ============================================================================
// VIEW: RouteMemoPanel (МНЕМОСХЕМА)
// ============================================================================
Ext.define('Store.passenger_transit.view.RouteMemoPanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-memo-panel',

    initComponent: function () {
        var me = this;
        me.tbar = [
            { text: l('Прямой'), iconCls: 'fa fa-arrow-right', handler: function () { me.showDirection('forward'); }, scope: me },
            { text: l('Обратный'), iconCls: 'fa fa-arrow-left', handler: function () { me.showDirection('backward'); }, scope: me }
        ];
        me.items = [{
            xtype: 'panel', itemId: 'memoContent', autoScroll: true,
            html: '<div class="pt-memo-empty">' + l('Выберите маршрут') + '</div>'
        }];
        me.callParent(arguments);
    },

    loadRoute: function (route) {
        this.currentRoute = route;
        this.currentDirection = 'forward';
        this.down('#memoContent').update(this.renderMemo(route, 'forward'));
    },

    renderMemo: function (route, direction) {
        if (!route || !route.stops || route.stops.length === 0) {
            return '<div class="pt-memo-empty">' + l('Нет остановок') + '</div>';
        }
        var stops = route.stops;
        var html = '<div class="pt-memo-route">';
        html += '<div class="pt-memo-header">' + Ext.String.htmlEncode(route.name) + '</div>';
        html += '<div class="pt-memo-stops">';
        stops.forEach(function (stop, index) {
            var isForward = direction === 'forward';
            var cls = isForward ? 'pt-stop-forward' : 'pt-stop-backward';
            var number = isForward ? (index + 1) : (stops.length - index);
            html += '<div class="pt-memo-stop ' + cls + '" data-index="' + index + '">';
            html += '<div class="pt-memo-stop-number">' + number + '</div>';
            html += '<div class="pt-memo-stop-name">' + Ext.String.htmlEncode(stop.name) + '</div>';
            html += '</div>';
        });
        html += '</div></div>';
        return html;
    },

    highlightStop: function (index) {
        var me = this;
        var content = me.down('#memoContent');
        if (!content) return;
        var el = content.getEl();
        if (el) {
            el.query('.pt-memo-stop').forEach(function (node) {
                Ext.fly(node).removeCls('pt-memo-stop-highlight');
            });
            var target = el.query('.pt-memo-stop[data-index="' + index + '"]')[0];
            if (target) {
                Ext.fly(target).addCls('pt-memo-stop-highlight');
                target.scrollIntoView();
            }
        }
    },

    showDirection: function (direction) {
        if (this.currentRoute) {
            this.down('#memoContent').update(this.renderMemo(this.currentRoute, direction));
            this.currentDirection = direction;
        }
    }
});


// ============================================================================
// VIEW: TimelinePanel (ГРАФИК РЕЙСОВ)
// ============================================================================
Ext.define('Store.passenger_transit.view.TimelinePanel', {
    extend: 'Ext.panel.Panel',
    layout: 'fit',
    cls: 'pt-timeline-panel',

    initComponent: function () {
        var me = this;
        me.items = [{
            xtype: 'panel', itemId: 'chartContainer',
            html: '<div id="pt-timeline-chart" style="width:100%;height:100%;"></div>'
        }];
        me.callParent(arguments);
    },

    renderChart: function (timelineData) {
        if (!window.Highcharts) {
            Ext.log('passenger_transit: Highcharts not available');
            return;
        }
        var container = document.getElementById('pt-timeline-chart');
        if (!container) return;
        if (this.chart) this.chart.destroy();
        this.chart = Highcharts.chart(container, {
            chart: { type: 'column', backgroundColor: 'transparent' },
            title: { text: l('Рейсы по времени') },
            xAxis: { categories: timelineData.hours || [], title: { text: l('Время') } },
            yAxis: { title: { text: l('Количество рейсов') }, min: 0 },
            series: [{ name: l('Рейсы'), data: timelineData.trips || [], color: '#2563eb' }],
            credits: { enabled: false }
        });
    }
});
