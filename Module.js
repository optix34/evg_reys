// ============================================================================
// PILOT · Аналитика: страница отчёта BLE (панель вместо окна)
// ============================================================================

Ext.define('Store.passenger_transit.Module', {
    extend: 'Ext.Component',
    version: '3.21.0',
    STOPS: {"1065": {"№10": {"K2": [["296", "б. Камышовая (конечка троллейбусов)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["296", "б. Камышовая (конечка троллейбусов)"]]}, "№16": {"K2": [["18", "б.Омега"], ["270", "пл. Восставших (на стороне больницы)"]], "K1": [["270", "пл. Восставших (на стороне больницы)"], ["18", "б.Омега"]]}, "№83": {"K2": [], "K1": []}, "№84": {"K2": [["270", "пл. Восставших (на стороне больницы)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["274", "ул. Горпищенко (конечная троллейбусная)"]], "K1": [["274", "ул. Горпищенко (конечная троллейбусная)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"], ["270", "пл. Восставших (на стороне больницы)"]]}, "№2": {"K2": [["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["270", "пл. Восставших (на стороне больницы)"], ["299", "Техучилище (вместо б. Стрелецкой)"]], "K1": [["299", "Техучилище (вместо б. Стрелецкой)"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"]]}, "№22": {"K2": [["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"]], "K1": [["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["253", "пл. Нахимова"], ["270", "пл. Восставших (на стороне больницы)"]]}, "№65": {"K2": [], "K1": []}, "№85": {"K2": [["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["270", "пл. Восставших (на стороне больницы)"], ["283", "ул. Комбрига Потапова (Фиолентовское кольцо)"]], "K1": [["283", "ул. Комбрига Потапова (Фиолентовское кольцо)"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"]]}, "№400": {"K2": [["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["270", "пл. Восставших (на стороне больницы)"], ["299", "Техучилище (вместо б. Стрелецкой)"], ["278", "ул. Рыбацкий причал"], ["300", "ул. Адмирала Фадеева (Белый Парус)"]], "K1": [["300", "ул. Адмирала Фадеева (Белый Парус)"], ["278", "ул. Рыбацкий причал"], ["299", "Техучилище (вместо б. Стрелецкой)"], ["270", "пл. Восставших (на стороне больницы)"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"]]}}, "1163": {"№1": {"K2": [["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["277", "Радарная (Дергачи)"]], "K1": [["272", "Кинотеатр \"Парус\" (ул. Мореходная)"], ["277", "Радарная (Дергачи)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["273", "Железнодорожный вокзал (из города под 33)"]]}, "№4": {"K2": [["252", "пл. Геннериха (вместо Малахова кургана)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"], ["270", "пл. Восставших (на стороне больницы)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["252", "пл. Геннериха (вместо Малахова кургана)"]]}, "№17": {"K2": [["266", "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["277", "Радарная (Дергачи)"], ["284", "ул. Генерала Жидилова"]], "K1": [["284", "ул. Генерала Жидилова"], ["277", "Радарная (Дергачи)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["266", "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)"]]}, "№25": {"K2": [["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"]], "K1": [["273", "Железнодорожный вокзал (из города под 33)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"]]}, "№26": {"K2": [["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["277", "Радарная (Дергачи)"]], "K1": [["272", "Кинотеатр \"Парус\" (ул. Мореходная)"], ["277", "Радарная (Дергачи)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"]]}, "№28": {"K2": [["284", "ул. Генерала Жидилова"], ["272", "Кинотеатр \"Парус\" (ул. Мореходная)"]], "K1": [["272", "Кинотеатр \"Парус\" (ул. Мореходная)"], ["249", "ул. Адмирала Макарова"]]}, "№66": {"K2": [], "K1": []}, "№71": {"K2": [["277", "Радарная (Дергачи)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["273", "Железнодорожный вокзал (из города под 33)"]], "K1": [["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["277", "Радарная (Дергачи)"]]}, "№107": {"K2": [["277", "Радарная (Дергачи)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["270", "пл. Восставших (на стороне больницы)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["274", "ул. Горпищенко (конечная троллейбусная)"], ["277", "Радарная (Дергачи)"]]}, "№109": {"K2": [["255", "ул. Будищева"], ["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"], ["270", "пл. Восставших (на стороне больницы)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["255", "ул. Будищева"]]}, "№110": {"K2": [["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"], ["270", "пл. Восставших (на стороне больницы)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"]]}, "№112": {"K2": [["272", "Кинотеатр \"Парус\" (ул. Мореходная)"], ["252", "пл. Геннериха (вместо Малахова кургана)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"], ["270", "пл. Восставших (на стороне больницы)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["270", "пл. Восставших (на стороне больницы)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["252", "пл. Геннериха (вместо Малахова кургана)"]]}, "№195": {"K2": [["302", "ул. Маринеско"], ["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"], ["255", "ул. Будищева"], ["274", "ул. Горпищенко (конечная троллейбусная)"]], "K1": [["274", "ул. Горпищенко (конечная троллейбусная)"], ["255", "ул. Будищева"], ["273", "Железнодорожный вокзал (из города под 33)"], ["270", "пл. Восставших (на стороне больницы)"], ["302", "ул. Маринеско"]]}, "№74": {"K2": [], "K1": []}}, "1034": {"26А": {"K2": [["284", "ул. Генерала Жидилова"], ["260", "Сады (вместо Сапун-Горы, Диорама)"]], "K1": [["266", "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)"], ["260", "Сады (вместо Сапун-Горы, Диорама)"], ["284", "ул. Генерала Жидилова"]]}, "45": {"K2": [], "K1": []}, "49": {"K2": [], "K1": []}, "51": {"K2": [], "K1": []}, "51А": {"K2": [], "K1": []}, "52А": {"K2": [], "K1": []}, "55": {"K2": [], "K1": []}, "56": {"K2": [], "K1": []}, "62": {"K2": [], "K1": []}, "106": {"K2": [], "K1": []}, "127": {"K2": [], "K1": []}}, "1031": {"№8": {"K2": [["316", "пл. 1-го Мая (сторона Избушки рыбака)"]], "K1": [["316", "пл. 1-го Мая (сторона Избушки рыбака)"]]}, "№14": {"K2": [["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["18", "б.Омега"]], "K1": [["18", "б.Омега"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"]]}, "№27": {"K2": [["315", "1-е отделение Золотой балки"], ["316", "пл. 1-го Мая (сторона Избушки рыбака)"]], "K1": []}, "№29": {"K2": [["266", "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"]], "K1": [["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"], ["271", "пл. Ушакова (Театр Лавренева)"], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"]]}, "№31": {"K2": [["273", "Железнодорожный вокзал (из города под 33)"], ["253", "пл. Нахимова"]], "K1": [["271", "пл. Ушакова (Театр Лавренева)"], ["273", "Железнодорожный вокзал (из города под 33)"]]}, "№36": {"K2": [], "K1": []}, "№38": {"K2": [], "K1": []}, "№42": {"K2": [], "K1": []}, "№46": {"K2": [], "K1": []}, "№48": {"K2": [], "K1": []}, "№52": {"K2": [], "K1": []}, "№73": {"K2": [["270", "пл. Восставших (на стороне больницы)"]], "K1": [["270", "пл. Восставших (на стороне больницы)"], ["271", "пл. Ушакова (Театр Лавренева)"]]}, "№97": {"K2": [["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"], ["267", "5-й км Балаклавского шоссе (Платформа № 16, Пригород)"], ["316", "пл. 1-го Мая (сторона Избушки рыбака)"]], "K1": [["316", "пл. 1-го Мая (сторона Избушки рыбака)"], ["268", "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)"]]}, "№137": {"K2": [["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"], ["248", "СТ \"Минер\""]], "K1": [["248", "СТ \"Минер\""], ["258", "Кинотеатр \"Москва\" (ТЦ \"Московский\")"]]}}},

    BASE: 'https://optix34.github.io/evg_reys/',

    // маршруты клиентов: конечные, метки, план (для живого расчёта)
    ROUTES: {
     "ЗЕНИТ-АВТОТРАНС": [
      {
       "n": "№10",
       "t1": {
        "name": "ул. Челнокова",
        "tag": "279"
       },
       "t2": {
        "name": "пл. Восставших (на стороне больницы)",
        "tag": "270"
       },
       "plan": 100,
       "prio": 3
      },
      {
       "n": "№16",
       "t1": {
        "name": "ул. Маринеско",
        "tag": "302"
       },
       "t2": {
        "name": "пл. Нахимова",
        "tag": "253"
       },
       "plan": 120,
       "prio": 7
      },
      {
       "n": "№83",
       "t1": {
        "name": "ул. Шевченко",
        "tag": "282"
       },
       "t2": {
        "name": "пл. Восставших (на стороне больницы)",
        "tag": "270"
       },
       "plan": 230,
       "prio": 8
      },
      {
       "n": "№84",
       "t1": {
        "name": "ул. Шевченко",
        "tag": "282"
       },
       "t2": {
        "name": "Радарная (Дергачи)",
        "tag": "277"
       },
       "plan": 60,
       "mid": [
        "273",
        "274"
       ],
       "prio": 2
      },
      {
       "n": "№2",
       "t1": {
        "name": "п. Кальфа (Зенит-Автотранс)",
        "tag": "265"
       },
       "t2": {
        "name": "ул. Рыбацкий причал",
        "tag": "278"
       },
       "plan": 150,
       "prio": 9
      },
      {
       "n": "№22",
       "t1": {
        "name": "Херсонес Таврический",
        "tag": "298"
       },
       "t2": {
        "name": "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)",
        "tag": "268"
       },
       "plan": 64,
       "prio": 4
      },
      {
       "n": "№65",
       "t1": {
        "name": "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)",
        "tag": "266"
       },
       "t2": {
        "name": "Юхарина балка",
        "tag": "246"
       },
       "plan": 35,
       "prio": 5
      },
      {
       "n": "№85",
       "t1": {
        "name": "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)",
        "tag": "266"
       },
       "t2": {
        "name": "ул. Маринеско",
        "tag": "302"
       },
       "plan": 60,
       "mid": [
        "283",
        "258"
       ],
       "prio": 6
      },
      {
       "n": "№400",
       "t1": {
        "name": "п. Кальфа (Зенит-Автотранс)",
        "tag": "265"
       },
       "t2": {
        "name": "Аквапарк \"Зурбаган\" (ул. Парковая)",
        "tag": "297"
       },
       "plan": 110,
       "mid": [
        "300"
       ],
       "prio": 1
      }
     ],
     "СЕВТРАНСТРЕСТ": [
      {
       "n": "№1",
       "t1": {
        "name": "пл. Нахимова",
        "tag": "253"
       },
       "t2": {
        "name": "ул. Генерала Жидилова",
        "tag": "284"
       },
       "plan": 60
      },
      {
       "n": "№4",
       "t1": {
        "name": "ул. Адмирала Макарова",
        "tag": "249"
       },
       "t2": {
        "name": "Детская поликлиника (ул. Павла Корчагина)",
        "tag": "290"
       },
       "plan": 120,
       "mid": [
        "18"
       ],
       "prio": 2
      },
      {
       "n": "№17",
       "t1": {
        "name": "п. Кальфа (Севтранс-Сервис)",
        "tag": "281"
       },
       "t2": {
        "name": "Кинотеатр \"Парус\" (ул. Мореходная)",
        "tag": "272"
       },
       "plan": 50,
       "mid": [
        "277",
        "274"
       ]
      },
      {
       "n": "№25",
       "t1": {
        "name": "ул. Урожайная",
        "tag": "262"
       },
       "t2": {
        "name": "пл. Ластовая",
        "tag": "243"
       },
       "plan": 37
      },
      {
       "n": "№26",
       "t1": {
        "name": "п. Кальфа (Севтранс-Сервис)",
        "tag": "281"
       },
       "t2": {
        "name": "ул. Генерала Жидилова",
        "tag": "284"
       },
       "plan": 70,
       "mid": [
        "252"
       ]
      },
      {
       "n": "№28",
       "t1": {
        "name": "пл. Геннериха (вместо Малахова кургана)",
        "tag": "252"
       },
       "t2": {
        "name": "Троицкая балка",
        "tag": "275"
       },
       "plan": 60
      },
      {
       "n": "№66",
       "t1": {
        "name": "Сады (вместо Сапун-Горы, Диорама)",
        "tag": "260"
       },
       "t2": {
        "name": "ул. Будищева",
        "tag": "255"
       },
       "plan": 16
      },
      {
       "n": "№71",
       "t1": {
        "name": "Сады (вместо Сапун-Горы, Диорама)",
        "tag": "260"
       },
       "t2": {
        "name": "пл. Нахимова",
        "tag": "253"
       },
       "plan": 90
      },
      {
       "n": "№107",
       "t1": {
        "name": "Сады (вместо Сапун-Горы, Диорама)",
        "tag": "260"
       },
       "t2": {
        "name": "ул. Комбрига Потапова (Фиолентовское кольцо)",
        "tag": "283"
       },
       "plan": 80
      },
      {
       "n": "№109",
       "t1": {
        "name": "Продмаг (вместо конечки на пр-те Победы)",
        "tag": "251"
       },
       "t2": {
        "name": "ул. Бориса Михайлова",
        "tag": "303"
       },
       "plan": 150
      },
      {
       "n": "№110",
       "t1": {
        "name": "пл. Ластовая",
        "tag": "243"
       },
       "t2": {
        "name": "ул. Маринеско",
        "tag": "302"
       },
       "plan": 90
      },
      {
       "n": "№112",
       "t1": {
        "name": "ул. Генерала Жидилова",
        "tag": "284"
       },
       "t2": {
        "name": "Детская поликлиника (ул. Павла Корчагина)",
        "tag": "290"
       },
       "plan": 90,
       "mid": [
        "18"
       ],
       "prio": 1
      },
      {
       "n": "№195",
       "t1": {
        "name": "Маяк-1",
        "tag": "304"
       },
       "t2": {
        "name": "Радарная (Дергачи)",
        "tag": "277"
       },
       "plan": 72
      },
      {
       "n": "№74",
       "t1": {
        "name": "Набережная Парк Победы (парковка)",
        "tag": "305"
       },
       "t2": {
        "name": "Херсонес Таврический",
        "tag": "298"
       },
       "plan": 40
      }
     ],
     "МАГИСТРАЛЬ-ЮГ": [
      {
       "n": "26А",
       "t1": {
        "name": "Кинотеатр \"Парус\" (ул. Мореходная)",
        "tag": "272"
       },
       "t2": {
        "name": "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)",
        "tag": "268"
       },
       "plan": 48
      },
      {
       "n": "45",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "с. Фронтовое (ул. 345-й дивизии)",
        "tag": "238"
       },
       "plan": 58
      },
      {
       "n": "49",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "ул. Загордянского",
        "tag": "236"
       },
       "plan": 40
      },
      {
       "n": "51",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "с. Дальнее",
        "tag": "240"
       },
       "plan": 20
      },
      {
       "n": "51А",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "ул. Симиренко",
        "tag": "241"
       },
       "plan": 8
      },
      {
       "n": "52А",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "п. Любимовка",
        "tag": "221"
       },
       "plan": 58
      },
      {
       "n": "55",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "ул. Загордянского",
        "tag": "236"
       },
       "plan": 40,
       "mid": [
        "242"
       ]
      },
      {
       "n": "56",
       "t1": {
        "name": "ул. Михайловская",
        "tag": "242"
       },
       "t2": {
        "name": "Нижняя Голландия",
        "tag": "234"
       },
       "plan": 6
      },
      {
       "n": "62",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "Станция \"Мекензиевы горы\"",
        "tag": "313"
       },
       "plan": 34
      },
      {
       "n": "106",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "ГРЭС",
        "tag": "309"
       },
       "plan": 30
      },
      {
       "n": "127",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "5-й км Балаклавского шоссе (Платформа № 16, Пригород)",
        "tag": "267"
       },
       "plan": 10
      }
     ],
     "ЕВРОТРАНС": [
      {
       "n": "№8",
       "t1": {
        "name": "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)",
        "tag": "268"
       },
       "t2": {
        "name": "Кадыковский комбинат",
        "tag": "314"
       },
       "plan": 0,
       "mid": [
        "316"
       ]
      },
      {
       "n": "№14",
       "t1": {
        "name": "п. Кальфа (Севтранс-Сервис)",
        "tag": "281"
       },
       "t2": {
        "name": "ул. Бориса Михайлова",
        "tag": "303"
       },
       "plan": 120
      },
      {
       "n": "№27",
       "t1": {
        "name": "Кадыковский комбинат",
        "tag": "314"
       },
       "t2": {
        "name": "ул. Благодатная (2-е отделение Золотой балки)",
        "tag": "290"
       },
       "plan": 0
      },
      {
       "n": "№29",
       "t1": {
        "name": "5-й км Балаклавского шоссе (Платформа № 9, Кальфа, въезд на ТПУ)",
        "tag": "268"
       },
       "t2": {
        "name": "ул. Мирная (Красная горка)",
        "tag": "257"
       },
       "plan": 34,
       "mid": [
        "273"
       ]
      },
      {
       "n": "№31",
       "t1": {
        "name": "ул. Мирная (Красная горка)",
        "tag": "257"
       },
       "t2": {
        "name": "пл. Восставших (на стороне больницы)",
        "tag": "270"
       },
       "plan": 23,
       "mid": [
        "273"
       ]
      },
      {
       "n": "№36",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "п. Кача",
        "tag": "247"
       },
       "plan": 70
      },
      {
       "n": "№38",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "п. Кача",
        "tag": "247"
       },
       "plan": 18,
       "mid": [
        "263"
       ]
      },
      {
       "n": "№42",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "п. Андреевка",
        "tag": "226"
       },
       "plan": 42
      },
      {
       "n": "№46",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "Нижняя Голландия",
        "tag": "234"
       },
       "plan": 140
      },
      {
       "n": "№48",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "Школа № 31 (Бартеньевка)",
        "tag": "239"
       },
       "plan": 136
      },
      {
       "n": "№52",
       "t1": {
        "name": "пл. Захарова",
        "tag": "223"
       },
       "t2": {
        "name": "п. Любимовка",
        "tag": "221"
       },
       "plan": 64
      },
      {
       "n": "№73",
       "t1": {
        "name": "пл. Нахимова",
        "tag": "253"
       },
       "t2": {
        "name": "Херсонес Таврический",
        "tag": "298"
       },
       "plan": 0
      },
      {
       "n": "№97",
       "t1": {
        "name": "5-й км Балаклавского шоссе (Платформа № 1, Камышовое шоссе)",
        "tag": "266"
       },
       "t2": {
        "name": "Кадыковский комбинат",
        "tag": "314"
       },
       "plan": 23
      },
      {
       "n": "№137",
       "t1": {
        "name": "пл. Ушакова (Театр Лавренева)",
        "tag": "271"
       },
       "t2": {
        "name": "п. Кача",
        "tag": "247"
       },
       "plan": 22
      }
     ]
    },

    CLIENTS: {
        "1065": { name: "ЗЕНИТ-АВТОТРАНС" },
        "1163": { name: "СЕВТРАНСТРЕСТ" },
        "1034": { name: "МАГИСТРАЛЬ-ЮГ" },
        "1031": { name: "ЕВРОТРАНС" }
    },

    initModule: function () {
        var me = this;
        window.__pt3Started = true;

        me.accountId = null;
        me.clientName = '';
        me.report = null;
        me.page = null;
        me.tabs = [];
        me.activeTabId = null;
        me.tabSeq = 1;
        me.hostEl = null;

        me.dateField = Ext.create('Ext.form.field.Date', {
            hideLabel: true, flex: 1, format: 'Y-m-d',
            value: new Date(new Date().getTime() - 86400000),
            listeners: {
                expand: function (f) {
                    try {
                        var pk = f.getPicker && f.getPicker();
                        if (pk && pk.setValue) pk.setValue(new Date());
                    } catch (e) { /* ignore */ }
                }
            }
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
                    if (me.accountId && me.accountId !== String(v)) me.resetTabs();
                    me.accountId = String(v);
                    me.clientName = (me.CLIENTS[me.accountId] || {}).name || (l('Договор') + ' ' + v);
                    me.updateStatus();
                    me.renderRoutesBase();
                    if (me.pageVisible()) me.clearReport();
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
            title: l('AI Диспетчер'),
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
        var changed = me.accountId && me.accountId !== String(id);
        me.accountId = String(id);
        if (changed) me.resetTabs();
        me.clientName = (me.CLIENTS[me.accountId] || {}).name || (l('Договор') + ' ' + id);
        me.equipment = null;
        me.loadEquipment();
        me.updateStatus();
        me.renderRoutesBase();
        if (me.pageVisible()) me.clearReport();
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
    // ------------------------------------------------------------------
    // Вкладки отчётов
    // ------------------------------------------------------------------
    tabByDate: function (date) {
        var found = null;
        Ext.each(this.tabs, function (t) { if (t.date === date) { found = t; return false; } });
        return found;
    },

    currentTab: function () {
        var me = this;
        var found = null;
        Ext.each(me.tabs, function (t) { if (t.id === me.activeTabId) { found = t; return false; } });
        return found;
    },

    tabTitle: function (date) {
        var p = String(date).split('-');
        return l('Отчёт') + ' · ' + p[2] + '.' + p[1] + '.' + p[0];
    },

    renderTabs: function () {
        var me = this;
        if (!me.tabStrip) return;
        if (!me.tabs.length) {
            me.tabStrip.update('');
            me.tabStrip.setVisible(false);
            return;
        }
        me.tabStrip.setVisible(true);

        var html = '';
        Ext.each(me.tabs, function (t) {
            html += '<div class="pt3-tab' + (t.id === me.activeTabId ? ' pt3-tab-active' : '') +
                '" data-tab="' + t.id + '">' +
                '<span class="pt3-tab-title">' + Ext.String.htmlEncode(me.tabTitle(t.date)) + '</span>' +
                '<span class="pt3-tab-x" data-close="' + t.id + '">✕</span></div>';
        });
        me.tabStrip.update('<div class="pt3-tabs-inner">' + html + '</div>');

        var el = me.tabStrip.getEl();
        if (el && !me._tabsBound) {
            me._tabsBound = true;
            el.on('click', function (e, target) {
                var closeId = target.getAttribute('data-close');
                if (closeId) { me.closeTab(parseInt(closeId, 10)); return; }
                var cur = target;
                while (cur && cur !== el.dom && !cur.getAttribute('data-tab')) cur = cur.parentNode;
                if (cur && cur !== el.dom) me.activateTab(parseInt(cur.getAttribute('data-tab'), 10));
            });
        }
    },

    createTab: function (date) {
        var me = this;
        var existing = me.tabByDate(date);
        if (existing) return existing;
        if (me.tabs.length >= 5) {
            Ext.Msg.alert(l('Лимит вкладок'), l('Открыто уже 5 отчётов. Закройте одну из вкладок.'));
            return null;
        }
        var tab = { id: me.tabSeq++, date: date, filter: '', report: null, view: null };
        me.tabs.push(tab);
        me.activeTabId = tab.id;
        me.renderTabs();
        return tab;
    },

    activateTab: function (id) {
        var me = this;
        me.activeTabId = id;
        var tab = me.currentTab();
        me.renderTabs();
        if (!tab) { me.clearReport(); return; }
        if (tab.filter !== undefined && me.plateFilter) me.plateFilter.setValue(tab.filter || '');
        if (tab.report) {
            me.report = tab.report;
            me.tagSeen = tab.report.tagSeen || null;
            me.tagPeriodEnd = tab.report.periodEnd || null;
            me.renderData(tab.view || tab.report);
            me.refreshTagWarnings();
        } else {
            me.clearReport();
        }
    },

    closeTab: function (id) {
        var me = this;
        var idx = -1;
        Ext.each(me.tabs, function (t, i) { if (t.id === id) { idx = i; return false; } });
        if (idx < 0) return;
        me.tabs.splice(idx, 1);
        if (me.activeTabId === id) {
            var next = me.tabs[idx] || me.tabs[idx - 1] || null;
            me.activeTabId = next ? next.id : null;
        }
        me.renderTabs();
        if (me.activeTabId) me.activateTab(me.activeTabId);
        else { me.report = null; me.clearReport(); }
    },

    resetTabs: function () {
        var me = this;
        me.tabs = [];
        me.activeTabId = null;
        me.report = null;
        me.renderTabs();
        me.clearReport();
    },

    openReport: function () {
        var me = this;
        me.ensurePage();
        if (!me.mountPage()) {
            me.statusText.update('<div class="pt3-status-inner pt3-warn">' +
                l('Не удалось разместить страницу отчёта') + '</div>');
            return;
        }
        me.overlayEl.show();
        me.renderRoutesBase();
        if (me.activeTabId && me.currentTab()) me.activateTab(me.activeTabId);
        else me.clearReport();
        if (!me.accountId) { me.pendingOpen = true; me.detectClient(); }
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
        var startTs = Math.floor(new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10), 0, 0, 0).getTime() / 1000);
        var endTs = startTs + 86399;
        var log = [];
        var veh = null;

        function finish() {
            me.showTestResult(l('история датчиков'), log.join('\n\n'));
        }

        function stepSensors() {
            Ext.Ajax.request({
                url: '/ax/sensors/sensors.php',
                method: 'GET',
                timeout: 60000,
                params: { cmd: 'get_without_limit', start: startTs, stop: endTs, agent_id: veh.id },
                success: function (resp) {
                    var t = resp.responseText || '';
                    var rows = 0, d = null;
                    try { d = Ext.decode(t); } catch (e) { d = null; }
                    if (d && Ext.isArray(d.data)) rows = d.data.length;
                    log.push('==== sensors.php get_without_limit · HTTP ' + resp.status +
                        ' · ' + t.length + ' симв. · записей: ' + rows + '\n' + t.substring(0, 2500));
                    stepList();
                },
                failure: function (resp) {
                    var t = '';
                    try { t = resp && resp.responseText ? resp.responseText : ''; } catch (e) { t = ''; }
                    log.push('==== sensors.php get_without_limit · HTTP ' +
                        (resp && resp.status ? resp.status : '?') + '\n' + t.substring(0, 1200));
                    stepList();
                }
            });
        }

        function stepList() {
            Ext.Ajax.request({
                url: '/ax/sensors/sensors.php',
                method: 'POST',
                timeout: 60000,
                params: { agent_id: veh.id },
                success: function (resp) {
                    log.push('==== sensors.php (список датчиков) · HTTP ' + resp.status + '\n' +
                        (resp.responseText || '').substring(0, 1500));
                    stepBigData();
                },
                failure: function () { stepBigData(); }
            });
        }

        function stepBigData() {
            Ext.Ajax.request({
                url: '/ax/sensors/bigdata.php',
                params: { sensors: '1', ts: startTs, te: endTs, speed: 1 },
                timeout: 60000,
                success: function (resp) {
                    log.push('==== bigdata (sensors=1) · HTTP ' + resp.status + '\n' +
                        (resp.responseText || '').substring(0, 800));
                    finish();
                },
                failure: function () { finish(); }
            });
        }

        me.showTestResult(l('проверяю…'), 'история датчиков за ' + date + '…');

        me.loadVehicles(function (vehs, raw) {
            if (!vehs.length) { me.showTestResult(l('объекты не найдены'), String(raw || '').substring(0, 3000)); return; }
            veh = vehs[0];
            log.push('тест на ' + veh.name + ' (id ' + veh.id + '), дата ' + date);
            stepSensors();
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

    // ------------------------------------------------------------------
    // Живой расчёт по истории датчиков (метки IButton)
    // ------------------------------------------------------------------
    clientConfig: function () {
        var me = this;
        var name = String(me.clientName || '').toUpperCase();
        var keys = Object.keys(me.ROUTES || {});
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            var short = k.split('-')[0];
            if (name.indexOf(short) >= 0) return { name: k, routes: me.ROUTES[k] };
        }
        return null;
    },

    fetchVisits: function (veh, start, stop, cb) {
        Ext.Ajax.request({
            url: '/ax/sensors/sensors.php',
            method: 'GET',
            timeout: 180000,
            params: { cmd: 'get_without_limit', start: start, stop: stop, agent_id: veh.id },
            success: function (resp) {
                var d = null;
                try { d = Ext.decode(resp.responseText); } catch (e) { d = null; }
                var rows = (d && Ext.isArray(d.data)) ? d.data : [];
                var visits = [], lastTag = null, lastTs = 0;
                Ext.each(rows, function (row) {
                    var ts = parseInt(row.unixtimestamp, 10) || 0;
                    var td = row.triggerdata || '';
                    var m = td.match(/IButton=([0-9A-Fa-f]+)/);
                    if (!m) return;
                    var tag = m[1];
                    if (!tag || tag === '0') return;
                    if (lastTag === tag && ts - lastTs <= 300) {
                        if (visits.length) visits[visits.length - 1].lastTs = ts;
                        lastTs = ts;
                        return;
                    }
                    visits.push({ ts: ts, tag: tag, lastTs: ts });
                    lastTag = tag; lastTs = ts;
                });
                cb(visits);
            },
            failure: function () { cb(null); }
        });
    },

    // промежуточные остановки направления: [[метка, название, время считывания или 0], ...]
    legStops: function (visits, rdef, side, dep, arr) {
        var me = this;
        var all = (me.STOPS || {})[String(me.accountId)] || {};
        var def = all[rdef.n];
        if (!def) return null;
        var list = (side === 'A') ? (def.K2 || []) : (def.K1 || []);
        if (!list.length) return null;
        var out = [];
        Ext.each(list, function (st) {
            var ts = 0;
            Ext.each(visits, function (v) {
                if (String(v.tag) === String(st[0]) && v.ts >= dep && v.ts <= arr) { ts = v.ts; return false; }
            });
            out.push([String(st[0]), st[1], ts]);
        });
        return out;
    },

    countRoute: function (visits, r) {
        var a = String(r.t1.tag), b = String(r.t2.tag);
        var events = [];
        Ext.each(visits, function (v) {
            var side = (v.tag === a) ? 'A' : (v.tag === b ? 'B' : null);
            if (!side) return;
            if (!events.length || events[events.length - 1].side !== side) {
                events.push({ side: side, ts: v.ts, last: v.ts, lastRaw: v.lastTs || v.ts });
            } else {
                events[events.length - 1].last = v.ts;   // последнее считывание на конечной
                events[events.length - 1].lastRaw = v.lastTs || v.ts;
            }
        });
        var a2b = 0, b2a = 0, legs = [];
        for (var i = 1; i < events.length; i++) {
            var dep = events[i - 1].ts, arr = events[i].ts;
            if (arr - dep > 7200) {
                // мягкий вариант: машина могла стоять на конечной — отбытие по последнему считыванию
                var alt = events[i - 1].last;
                if (alt > dep && arr - alt > 0 && arr - alt <= 7200) dep = alt;
            }
            if (arr - dep > 7200 || arr <= dep) continue;
            if (events[i - 1].side === 'A') a2b++; else b2a++;
            legs.push([events[i - 1].side, dep, arr, events[i - 1].ts, events[i - 1].last, events[i].ts, events[i].last, events[i - 1].lastRaw]);
        }
        return { trips: legs.length, a2b: a2b, b2a: b2a, legs: legs,
                 first: legs.length ? legs[0][1] : 0, last: legs.length ? legs[legs.length - 1][2] : 0 };
    },

    // сколько раз машина читала промежуточные метки маршрута в окне рейса
    midSupport: function (visits, mids, dep, arr) {
        if (!mids || !mids.length) return 0;
        var n = 0, win = 45 * 60;
        Ext.each(visits, function (v) {
            if (mids.indexOf(String(v.tag)) >= 0 && v.ts >= dep - win && v.ts <= arr + win) n++;
        });
        return n;
    },

    computeLive: function () {
        var me = this;
        var conf = me.clientConfig();
        if (!conf) {
            Ext.Msg.alert(l('Клиент не распознан'),
                l('Для договора') + ' "' + me.clientName + '" ' + l('нет справочника маршрутов'));
            return;
        }
        var date = me.dateIso();
        var openTab = me.tabByDate(date);
        if (openTab) { me.activateTab(openTab.id); return; }
        var tab = me.createTab(date);
        if (!tab) return;
        me.clearReport();
        var tagSeen = {};
        var failedList = [];
        var p = String(date).split('-');
        var start = Math.floor(new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10), 0, 0, 0).getTime() / 1000);
        var stop = start + 86359;

        me.ensurePage();
        if (!me.overlayEl) { me.openReport(); }

        var routes = conf.routes.map(function (r) {
            return { def: r, buses: [], trips: 0 };
        });
        // маршруты с приоритетом (у Зенита: 400, 84, 10, …) — чтобы №84 не «уходил» в №83
        var hasPrio = routes.some(function (r) { return !!r.def.prio; });
        var ordered = routes.slice().sort(function (a, b) {
            return (a.def.prio || 999) - (b.def.prio || 999);
        });

        if (me.page) me.page.setLoading(l('Расчёт отчёта…'));
        me.reportInfo.update('');

        me.loadVehicles(function (vehs) {
            if (!vehs.length) { me.showTestResult(l('ошибка'), 'нет объектов'); return; }
            var idx = 0, done = 0, failed = 0, multiCount = 0;
            me._cancelLive = false;

            function finish() {
                if (me.page) me.page.setLoading(false);
                var rows = [];
                var tB = 0, tT = 0, tP = 0;
                routes.forEach(function (r) {
                    r.buses.sort(function (x, y) { return y.trips - x.trips; });
                    var plan = r.def.plan || 0;
                    rows.push({
                        route: r.def.n,
                        terminals: r.def.t1.name + ' — ' + r.def.t2.name,
                        buses: r.buses.length,
                        trips: r.trips,
                        plan: plan,
                        diff: r.trips - plan,
                        pct: plan ? Math.round(r.trips * 1000 / plan) / 10 : null
                    });
                    tB += r.buses.length; tT += r.trips; tP += plan;
                });
                rows.sort(function (x, y) { return String(x.route).localeCompare(String(y.route)); });

                me.report = {
                    client: conf.name, date: date, vehicles_total: vehs.length,
                    vehicles_with_reads: done, vehicles_no_reader: failed,
                    unused: failedList, tagSeen: tagSeen, periodEnd: stop,
                    routes: rows.map(function (row) {
                        var src = null;
                        routes.forEach(function (r) { if (r.def.n === row.route) src = r; });
                        return {
                            route: row.route, t1: src.def.t1.name, t2: src.def.t2.name,
                            buses: row.buses, trips: row.trips, plan: row.plan,
                            details: src.buses.map(function (b) {
                                return {
                                    plate: b.plate, trips: b.trips, a2b: b.a2b, b2a: b.b2a,
                                    period: me.minutesLabel(b.first) + '–' + me.minutesLabel(b.last),
                                    legs: b.legs.map(function (leg) {
                                        return [leg[0], me.minutesLabel(leg[1]), me.minutesLabel(leg[2]), leg[3] || null, leg[4] || 0, leg[5] || 0, leg[6] || 0, leg[7] || 0];
                                    })
                                };
                            })
                        };
                    })
                };
                var doneTab = me.currentTab();
                if (doneTab) doneTab.report = me.report;
                me.tagSeen = tagSeen;
                me.tagPeriodEnd = stop;
                me.refreshTagWarnings();
                me.renderReport();
                if (me.plateFilter && String(me.plateFilter.getValue() || '').trim()) me.applyFilter();
            }

            function next() {
                if (me._cancelLive) return;
                if (idx >= vehs.length) { finish(); return; }
                var veh = vehs[idx++];
                if (idx % 5 === 0 && me.page) {
                    me.page.setLoading(l('Расчёт: ') + idx + ' / ' + vehs.length + ' · ' + veh.name);
                }
                me.fetchVisits(veh, start, stop, function (visits) {
                    if (!visits || !visits.length) {
                        failed++;
                        failedList.push({ id: veh.id, plate: veh.name });
                        next();
                        return;
                    }
                    Ext.each(visits, function (v) {
                        if (!tagSeen[v.tag] || v.ts > tagSeen[v.tag]) tagSeen[v.tag] = v.ts;
                    });
                    // смены маршрутов: каждый рейс относится к своему маршруту,
                    // при перекрытии выигрывает маршрут с промежуточными метками
                    var cand = [];
                    routes.forEach(function (r) {
                        var c = me.countRoute(visits, r.def);
                        Ext.each(c.legs || [], function (leg) {
                            cand.push({
                                dep: leg[1], arr: leg[2], side: leg[0], r: r,
                                mid: me.midSupport(visits, r.def.mid, leg[1], leg[2]),
                                prio: r.def.prio || 999,
                                stops: me.legStops(visits, r.def, leg[0], leg[1], leg[2]),
                                prevFirst: leg[3], prevLast: leg[4], curFirst: leg[5], prevLastRaw: leg[7]
                            });
                        });
                    });
                    if (cand.length) {
                        cand.sort(function (x, y) {
                            if (x.dep !== y.dep) return x.dep - y.dep;
                            if (y.mid !== x.mid) return y.mid - x.mid;
                            return x.prio - y.prio;
                        });
                        var accepted = [], lastEnd = -1e12;
                        Ext.each(cand, function (c) {
                            if (c.dep >= lastEnd - 120) { accepted.push(c); lastEnd = c.arr; return; }
                            if (!accepted.length) return;
                            var prev = accepted[accepted.length - 1];
                            var better = (c.mid > prev.mid) || (c.mid === prev.mid && c.prio < prev.prio);
                            if (better && c.r !== prev.r) {
                                accepted.pop();
                                accepted.push(c);
                                lastEnd = accepted[accepted.length - 1].arr;
                            }
                        });
                        if (accepted.length) {
                            done++;
                            var byRoute = [];
                            Ext.each(accepted, function (c) {
                                var slot = null;
                                Ext.each(byRoute, function (x) { if (x.r === c.r) { slot = x; return false; } });
                                if (!slot) { slot = { r: c.r, legs: [] }; byRoute.push(slot); }
                                slot.legs.push(c);
                            });
                            if (byRoute.length > 1) multiCount++;
                            Ext.each(byRoute, function (slot) {
                                var legs = slot.legs;
                                slot.r.buses.push({
                                    plate: veh.name, trips: legs.length,
                                    a2b: legs.filter(function (l) { return l.side === 'A'; }).length,
                                    b2a: legs.filter(function (l) { return l.side === 'B'; }).length,
                                    first: legs[0].dep, last: legs[legs.length - 1].arr,
                                    legs: legs.map(function (l) { return [l.side, l.dep, l.arr, l.stops, l.prevFirst, l.prevLast, l.curFirst, l.prevLastRaw]; })
                                });
                                slot.r.trips += legs.length;
                            });
                        }
                    }
                    setTimeout(next, 120);
                });
            }
            next();
        });
    },

    // ------------------------------------------------------------------
    // Excel (.xlsx) без внешних библиотек
    // ------------------------------------------------------------------
    _crc32: function (bytes) {
        var table = this._crcTable;
        if (!table) {
            table = this._crcTable = [];
            for (var n = 0; n < 256; n++) {
                var c = n;
                for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
                table[n] = c >>> 0;
            }
        }
        var crc = 0xFFFFFFFF;
        for (var i = 0; i < bytes.length; i++) {
            crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 0xFF];
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    },

    _zip: function (files) {
        var me = this;
        var enc = new TextEncoder();
        var parts = [], central = [], offset = 0;

        function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
        function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }

        files.forEach(function (f) {
            var nameBytes = enc.encode(f.name);
            var data = f.data instanceof Uint8Array ? f.data : enc.encode(f.data);
            var crc = me._crc32(data);
            var local = [0x50, 0x4B, 0x03, 0x04]
                .concat(u16(20), u16(0), u16(0), u16(0), u16(0))
                .concat(u32(crc), u32(data.length), u32(data.length))
                .concat(u16(nameBytes.length), u16(0))
                .concat(Array.prototype.slice.call(nameBytes));
            parts.push(new Uint8Array(local), data);

            var cd = [0x50, 0x4B, 0x01, 0x02]
                .concat(u16(20), u16(20), u16(0), u16(0), u16(0), u16(0))
                .concat(u32(crc), u32(data.length), u32(data.length))
                .concat(u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0))
                .concat(u32(0), u32(offset))
                .concat(Array.prototype.slice.call(nameBytes));
            central.push(new Uint8Array(cd));
            offset += local.length + data.length;
        });

        var cdSize = central.reduce(function (s, a) { return s + a.length; }, 0);
        var end = [0x50, 0x4B, 0x05, 0x06]
            .concat(u16(0), u16(0), u16(files.length), u16(files.length))
            .concat(u32(cdSize), u32(offset), u16(0));

        var total = offset + cdSize + end.length;
        var out = new Uint8Array(total);
        var pos = 0;
        parts.concat(central).forEach(function (a) { out.set(a, pos); pos += a.length; });
        out.set(new Uint8Array(end), pos);
        return out;
    },

    _xmlEsc: function (s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    },

    _colName: function (i) {
        var s = '';
        while (i >= 0) { s = String.fromCharCode(65 + (i % 26)) + s; i = Math.floor(i / 26) - 1; }
        return s;
    },

    _stylesXml: function () {
        var fonts = '<fonts count="5">' +
            '<font><sz val="10"/><color theme="1"/><name val="Calibri"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
            '<font><b/><sz val="10"/><color theme="1"/><name val="Calibri"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FF15803D"/><name val="Calibri"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>' +
            '</fonts>';
        var fills = '<fills count="4">' +
            '<fill><patternFill patternType="none"/></fill>' +
            '<fill><patternFill patternType="gray125"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FFD9E2F3"/><bgColor indexed="64"/></patternFill></fill>' +
            '</fills>';
        var borders = '<borders count="2">' +
            '<border><left/><right/><top/><bottom/><diagonal/></border>' +
            '<border>' +
            '<left style="thin"><color rgb="FFBFC9D9"/></left>' +
            '<right style="thin"><color rgb="FFBFC9D9"/></right>' +
            '<top style="thin"><color rgb="FFBFC9D9"/></top>' +
            '<bottom style="thin"><color rgb="FFBFC9D9"/></bottom>' +
            '<diagonal/></border></borders>';

        function xf(numFmt, font, fill, align, applyNum) {
            return '<xf numFmtId="' + numFmt + '" fontId="' + font + '" fillId="' + fill + '" borderId="1" xfId="0"' +
                (applyNum ? ' applyNumberFormat="1"' : '') +
                ' applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">' +
                '<alignment horizontal="' + align + '" vertical="center" wrapText="1"/></xf>';
        }

        var cellXfs = '<cellXfs count="10">' +
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
            xf(0, 1, 2, 'center') +      // 1 шапка
            xf(0, 0, 0, 'left') +        // 2 текст
            xf(0, 0, 0, 'right') +       // 3 число
            xf(0, 2, 3, 'left') +        // 4 итог текст
            xf(0, 2, 3, 'right') +       // 5 итог число
            xf(0, 3, 0, 'right') +       // 6 зелёное число
            xf(0, 4, 0, 'right') +       // 7 красное число
            xf(164, 3, 0, 'right') +     // 8 зелёный процент
            xf(164, 4, 0, 'right') +     // 9 красный процент
            '</cellXfs>';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.0&quot;%&quot;"/></numFmts>' +
            fonts + fills + borders +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            cellXfs +
            '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
            '</styleSheet>';
    },

    _sheetXml: function (rows, styles, widths) {
        var me = this;
        var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetViews><sheetView workbookViewId="0">' +
            '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
            '</sheetView></sheetViews>';

        if (widths && widths.length) {
            xml += '<cols>';
            widths.forEach(function (w, i) {
                xml += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
            });
            xml += '</cols>';
        }

        xml += '<sheetData>';
        rows.forEach(function (row, r) {
            xml += '<row r="' + (r + 1) + '"' + (r === 0 ? ' ht="30" customHeight="1"' : '') + '>';
            row.forEach(function (val, c) {
                var ref = me._colName(c) + (r + 1);
                var st = (styles && styles[r] && styles[r][c] != null) ? styles[r][c] : 0;
                var sAttr = st ? ' s="' + st + '"' : '';
                if (val === null || val === undefined || val === '') {
                    if (st) xml += '<c r="' + ref + '"' + sAttr + '/>';
                    return;
                }
                if (typeof val === 'number' && isFinite(val)) {
                    xml += '<c r="' + ref + '"' + sAttr + '><v>' + val + '</v></c>';
                } else {
                    xml += '<c r="' + ref + '"' + sAttr + ' t="inlineStr"><is><t xml:space="preserve">' +
                        me._xmlEsc(val) + '</t></is></c>';
                }
            });
            xml += '</row>';
        });
        return xml + '</sheetData></worksheet>';
    },

    _buildXlsx: function (sheets) {
        var me = this;
        var sheetXml = sheets.map(function (s) { return me._sheetXml(s.rows, s.styles, s.cols); });
        var n = sheets.length;

        var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
        for (var i = 0; i < n; i++) {
            contentTypes += '<Override PartName="/xl/worksheets/sheet' + (i + 1) +
                '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        }
        contentTypes += '</Types>';

        var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>';

        var wbSheets = '', wbRels = '';
        sheets.forEach(function (s, i) {
            wbSheets += '<sheet name="' + me._xmlEsc(s.name) + '" sheetId="' + (i + 1) +
                '" r:id="rId' + (i + 1) + '"/>';
            wbRels += '<Relationship Id="rId' + (i + 1) +
                '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' +
                (i + 1) + '.xml"/>';
        });
        wbRels += '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';

        var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
            wbSheets + '</sheets></workbook>';

        var wbRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            wbRels + '</Relationships>';

        var files = [
            { name: '[Content_Types].xml', data: contentTypes },
            { name: '_rels/.rels', data: rels },
            { name: 'xl/workbook.xml', data: workbook },
            { name: 'xl/_rels/workbook.xml.rels', data: wbRelsXml },
            { name: 'xl/styles.xml', data: me._stylesXml() }
        ];
        sheetXml.forEach(function (x, i) {
            files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: x });
        });
        return me._zip(files);
    },

    // Выгрузка текущего отчёта в Excel (оформленный .xlsx)
    exportExcel: function () {
        var me = this;
        var rep = me.viewReport || me.report;
        if (!rep) { Ext.Msg.alert(l('Нет данных'), l('Сначала постройте отчёт кнопкой «Построить»')); return; }

        var sumRows = [[l('Маршрут'), l('Конечная 1'), l('Конечная 2'), l('Бортов'), l('Рейсов'),
                        l('План'), l('Отклонение'), l('Выполнение, %')]];
        var sumStyles = [[1, 1, 1, 1, 1, 1, 1, 1]];

        var busRows = [[l('Маршрут'), l('Гос. номер'), l('Рейсов'), l('К1 → К2'), l('К2 → К1'), l('Период')]];
        var busStyles = [[1, 1, 1, 1, 1, 1]];

        var legRows = [[l('Маршрут'), l('Гос. номер'), l('Откуда'), l('Куда'),
                        l('Отправление'), l('Прибытие'), l('В пути, мин')]];
        var legStyles = [[1, 1, 1, 1, 1, 1, 1]];

        var tB = 0, tT = 0, tP = 0;

        Ext.each(rep.routes || [], function (r) {
            var plan = r.plan || 0;
            var pct = plan ? Math.round(r.trips * 1000 / plan) / 10 : '';
            sumRows.push([r.route, r.t1, r.t2, r.buses, r.trips, plan, r.trips - plan, pct]);
            sumStyles.push([2, 2, 2, 3, 3, 3, (r.trips - plan) >= 0 ? 6 : 7, (pct === '' ? 3 : (pct >= 100 ? 8 : 9))]);

            tB += r.buses; tT += r.trips; tP += plan;

            Ext.each(r.details || [], function (b) {
                busRows.push([r.route, b.plate, b.trips, b.a2b, b.b2a, b.period]);
                busStyles.push([2, 2, 3, 3, 3, 2]);
                Ext.each(b.legs || [], function (leg) {
                    legRows.push([r.route, b.plate,
                        leg[0] === 'A' ? r.t1 : r.t2,
                        leg[0] === 'A' ? r.t2 : r.t1,
                        leg[1], leg[2], me.minutesBetween(leg[1], leg[2])]);
                    legStyles.push([2, 2, 2, 2, 2, 2, 3]);
                });
            });
        });

        var totalPct = tP ? Math.round(tT * 1000 / tP) / 10 : '';
        sumRows.push([l('ИТОГО'), '', '', tB, tT, tP, tT - tP, totalPct]);
        sumStyles.push([4, 4, 4, 5, 5, 5, (tT - tP) >= 0 ? 6 : 7, (totalPct === '' ? 5 : (totalPct >= 100 ? 8 : 9))]);

        try {
            var data = me._buildXlsx([
                { name: l('Свод'), rows: sumRows, styles: sumStyles, cols: [16, 34, 34, 9, 9, 9, 12, 13] },
                { name: l('Автобусы'), rows: busRows, styles: busStyles, cols: [16, 14, 9, 10, 10, 16] },
                { name: l('Рейсы'), rows: legRows, styles: legStyles, cols: [16, 14, 34, 34, 12, 11, 12] }
            ]);
            var blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'BLE-' + String(rep.client || 'report').replace(/[^\wА-Яа-яЁё-]+/g, '_') +
                '-' + rep.date + '.xlsx';
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { document.body.removeChild(a); }, 1000);
        } catch (e) {
            Ext.Msg.alert(l('Ошибка экспорта'), Ext.String.htmlEncode(String(e && e.message || e)));
        }
    },

    minutesLabel: function (ts) {
        if (!ts) return '—';
        var d = new Date(ts * 1000);
        var hh = ('0' + d.getHours()).slice(-2);
        var mm = ('0' + d.getMinutes()).slice(-2);
        return hh + ':' + mm;
    },

    // Справочник маршрутов клиента — показываем всегда, даже без данных за дату
    // Пустое состояние: только справочник маршрутов, данные — после «Построить»
    clearReport: function () {
        var me = this;
        if (!me.page) return;
        me.summaryStore.loadData([]);
        me.detailStore.loadData([]);
        me.legsStore.loadData([]);
        me.report = null;
        me.tagSeen = null;
        me.tagPeriodEnd = null;
        me.selectedRoute = null;
        me.reportInfo.update('');
        me.detailGrid.setTitle(l('Автобусы'));
        me.legsGrid.setTitle(l('Рейсы'));
    },

    renderRoutesBase: function () {
        var me = this;
        var conf = me.clientConfig();
        if (!conf || !me.routesStore) return;
        var rows = conf.routes.map(function (r) {
            return {
                route: r.n,
                terminals: r.t1.name + ' — ' + r.t2.name,
                tag1: r.t1.tag,
                tag2: r.t2.tag
            };
        });
        rows.sort(function (a, b) { return String(a.route).localeCompare(String(b.route)); });
        me.routesStore.loadData(rows);
    },

    // ячейка метки: если метка молчит дольше 4 часов — красный треугольник
    tagCell: function (tag) {
        var me = this;
        var html = Ext.String.htmlEncode(String(tag == null ? '' : tag));
        if (!me.tagSeen) return html;          // отчёт ещё не строился — без значков
        var seen = me.tagSeen[String(tag)];
        if (!seen) {
            html += ' <span class="pt3-tag-warn" data-qtip="' + l('не работает') + '">' +
                '<i class="fa fa-exclamation-triangle"></i></span>';
        }
        return html;
    },

    // перерисовать метки в таблице маршрутов
    refreshTagWarnings: function () {
        var me = this;
        if (me.routesGrid) me.routesGrid.getView().refresh();
    },

    // загрузка справочника оборудования (обновляется скриптом)
    loadEquipment: function (cb) {
        var me = this;
        if (!me.accountId) { if (cb) cb(); return; }
        Ext.Ajax.request({
            url: me.BASE + 'data/equipment_' + me.accountId + '.json',
            timeout: 30000,
            success: function (resp) {
                try { me.equipment = Ext.decode(resp.responseText); } catch (e) { me.equipment = null; }
                if (cb) cb();
            },
            failure: function () { me.equipment = null; if (cb) cb(); }
        });
    },

    // клик по остановке в раскрытом рейсе — выделяем её (одна в пределах рейса)
    bindStopClick: function () {
        var me = this;
        if (!me.legsGrid || me._stopClickBound) return;
        var view = me.legsGrid.getView();
        var el = view && view.getEl();
        if (!el) return;
        me._stopClickBound = true;
        el.on('click', function (e, target) {
            var tr = Ext.fly(target).up('tr.pt3-stop-row');
            if (!tr) return;
            var wrap = Ext.fly(tr.dom).up('.pt3-stops-wrap');
            if (!wrap) return;
            Ext.each(wrap.query('tr.pt3-stop-sel'), function (r) { r.classList.remove('pt3-stop-sel'); });
            tr.dom.classList.add('pt3-stop-sel');
        });
    },

    ensurePage: function () {
        var me = this;
        if (me.page) return;

        me.winDate = Ext.create('Ext.form.field.Date', {
            hideLabel: true, width: 150, format: 'Y-m-d',
            value: me.dateField.getValue() || new Date(),
            listeners: {
                change: function () { if (me.pageVisible()) me.renderRoutesBase(); },
                expand: function (f) {
                    try {
                        var pk = f.getPicker && f.getPicker();
                        if (pk && pk.setValue) pk.setValue(new Date());
                    } catch (e) { /* ignore */ }
                }
            }
        });

        me.plateFilter = Ext.create('Ext.form.field.Text', {
            width: 190, emptyText: l('Гос. номер'),
            triggers: {
                clear: { cls: 'x-form-clear-trigger', handler: function (f) { f.setValue(''); } }
            },
            listeners: {
                change: function () { me.applyFilter(); }
            }
        });

        me.reportInfo = Ext.create('Ext.Component', { cls: 'pt3-report-info', html: '' });

        me.tabStrip = Ext.create('Ext.Component', { cls: 'pt3-tabs', html: '' });

        me.routesStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'terminals', 'tag1', 'tag2'], data: []
        });
        me.summaryStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'terminals', 'buses', 'trips', 'plan', 'diff', 'pct'], data: []
        });
        me.detailStore = Ext.create('Ext.data.Store', {
            fields: ['plate', 'trips', 'a2b', 'b2a', 'period'], data: []
        });
        me.legsStore = Ext.create('Ext.data.Store', {
            fields: ['route', 'plate', 'from', 'to', 'dep', 'arr', 'minutes', 'stops', 'hasStops', 'stopsText', 'stopsHead'], data: []
        });

        me.routesGrid = Ext.create('Ext.grid.Panel', {
            store: me.routesStore, border: false, cls: 'pt3-routes-grid',
            header: {
                title: l('Маршруты клиента'),
                items: [{
                    xtype: 'button',
                    text: l('Построить'),
                    iconCls: 'fa fa-calculator',
                    cls: 'pt3-btn-build',
                    scale: 'small',
                    margin: '0 10 0 0',
                    handler: function () { me.computeLive(); }
                }]
            },
            columns: [
                { text: l('№'), dataIndex: 'route', width: 55 },
                { text: l('Конечные'), dataIndex: 'terminals', flex: 1,
                  renderer: function (v) { return Ext.String.htmlEncode(v); } },
                {
                    text: l('Метка 1'), dataIndex: 'tag1', width: 85, align: 'center',
                    renderer: function (v) { return me.tagCell(v); }
                },
                {
                    text: l('Метка 2'), dataIndex: 'tag2', width: 85, align: 'center',
                    renderer: function (v) { return me.tagCell(v); }
                }
            ],
            disableSelection: true
        });

        me.summaryGrid = Ext.create('Ext.grid.Panel', {
            store: me.summaryStore, border: false, cls: 'pt3-summary-grid',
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
            viewConfig: {
                getRowClass: function (rec) {
                    return rec.get('isTotal') ? 'pt3-total-row' : '';
                }
            },
            listeners: {
                selectionchange: function (sel, recs) {
                    if (recs.length && !recs[0].get('isTotal')) me.selectRoute(recs[0].get('route'));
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
                { text: l('В пути, мин'), dataIndex: 'minutes', width: 90, align: 'center' },
                { text: l('Остановки'), dataIndex: 'stopsText', width: 130, align: 'center' }
            ],
            plugins: [{
                ptype: 'rowexpander',
                expandOnDblClick: true,
                rowBodyTpl: new Ext.XTemplate(
                    '<tpl if="hasStops">',
                    '<div class="pt3-stops-wrap">',
                    '<table class="pt3-stops-table"><tbody>',
                    '<tpl for="stops">',
                    '<tr class="pt3-stop-row {rowCls}">',
                    '<td class="pt3-stop-mark">{mark}</td>',
                    '<td class="pt3-stop-time">{time}</td>',
                    '<td class="pt3-stop-tag">{tag}</td>',
                    '<td class="pt3-stop-name">{name}</td>',
                    '</tr>',
                    '</tpl>',
                    '</tbody></table>',
                    '</div>',
                    '<tpl else>',
                    '<div class="pt3-stops-nodata">' + l('Нет данных о промежуточных остановках по направлению') + '</div>',
                    '</tpl>'
                )
            }],
            listeners: {
                viewready: function () { me.bindStopClick(); }
            }
        });

        me.page = Ext.create('Ext.panel.Panel', {
            layout: 'border', border: false, cls: 'pt3-report-page',
            tbar: [
                me.winDate,
                me.plateFilter,
                { text: l('Excel'), iconCls: 'fa fa-file-excel', handler: function () { me.exportExcel(); } },
                '->',
                { xtype: 'tbtext', cls: 'pt-version', text: 'v' + me.version }
            ],
            items: [
                {
                    region: 'west', width: 480, split: true, layout: 'fit', border: false,
                    cls: 'pt3-west', items: [me.routesGrid]
                },
                {
                    region: 'center', layout: 'border', border: false, cls: 'pt3-center',
                    dockedItems: [me.tabStrip, me.reportInfo],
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
        me.renderRoutesBase();
        me.clearReport();
    },

    loadReport: function () {
        var me = this;
        if (!me.page) return;
        var date = me.dateIso();
        me.summaryStore.loadData([]);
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
                // отчёт за дату не сформирован — пустые таблицы, справочник маршрутов остаётся
                me.reportInfo.update('');
                me.renderRoutesBase();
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
                        me.reportInfo.update('');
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
        if (!me.report) return;
        me.renderData(me.report);
    },

    // оставляет только машины, подходящие под фильтр (и маршруты, где они работали)
    applyFilter: function () {
        var me = this;
        if (!me.report || !me.page) return;
        var q = me.plateFilter ? String(me.plateFilter.getValue() || '') : '';
        var tab = me.currentTab();
        if (tab) tab.filter = q;
        q = q.toUpperCase().replace(/\s+/g, '');
        if (!q) { me.renderData(me.report); return; }

        var routes = [];
        Ext.each(me.report.routes || [], function (r) {
            var buses = [];
            Ext.each(r.details || [], function (b) {
                var p = String(b.plate || '').toUpperCase().replace(/\s+/g, '');
                if (p.indexOf(q) >= 0) buses.push(b);
            });
            if (!buses.length) return;
            var trips = 0;
            Ext.each(buses, function (b) { trips += b.trips; });
            routes.push({
                route: r.route, t1: r.t1, t2: r.t2,
                buses: buses.length, trips: trips, plan: r.plan || 0, details: buses
            });
        });

        me.renderData({
            client: me.report.client, date: me.report.date, routes: routes,
            vehicles_total: me.report.vehicles_total,
            vehicles_with_reads: me.report.vehicles_with_reads,
            vehicles_no_reader: me.report.vehicles_no_reader,
            unused: me.report.unused, tagSeen: me.report.tagSeen, periodEnd: me.report.periodEnd
        });
    },

    bindUnusedClick: function () {
        var me = this;
        if (!me.reportInfo) return;
        var el = me.reportInfo.getEl();
        if (!el || me._unusedBound) return;
        me._unusedBound = true;
        el.on('click', function (e, target) {
            var cur = target;
            while (cur && cur !== el.dom && !(cur.getAttribute && cur.getAttribute('data-unused'))) cur = cur.parentNode;
            if (cur && cur !== el.dom) me.showUnused();
        });
    },

    // список машин, которые не поехали по маршрутам (нет считываний)
    showUnused: function () {
        var me = this;
        var rep = me.viewReport || me.report;
        if (!rep) return;
        if (!me.equipment) {
            me.loadEquipment(function () { me.showUnused(); });
            return;
        }
        var unused = rep.unused || [];
        var eq = me.equipment || {};
        var rows = [];
        Ext.each(unused, function (v) {
            var info = eq[String(v.id)] || {};
            var cfg = String(info.config || '').trim();
            var label = cfg || '—';
            if (!cfg || cfg.toUpperCase().indexOf('M25') < 0) label += ' (' + l('без считывателя') + ')';
            rows.push({ plate: v.plate, equip: label });
        });
        if (!rows.length) {
            Ext.Msg.alert(l('Не задействованы'), l('Все объекты участвовали в расчёте'));
            return;
        }
        var store = Ext.create('Ext.data.Store', {
            fields: ['plate', 'equip'], data: rows
        });
        var win = Ext.create('Ext.window.Window', {
            title: l('Не задействованы') + ' (' + rows.length + ')',
            width: 460, height: 460, modal: true, layout: 'fit', cls: 'pt3-unused-window',
            items: [{
                xtype: 'grid', store: store, border: false,
                columns: [
                    { text: l('Гос. номер'), dataIndex: 'plate', flex: 1 },
                    { text: l('Оборудование'), dataIndex: 'equip', flex: 1 }
                ]
            }],
            buttons: [{ text: l('Закрыть'), handler: function () { win.close(); } }]
        });
        win.show();
    },

    renderData: function (rep) {
        var me = this;
        me.viewReport = rep;
        var tab = me.currentTab();
        if (tab) { tab.view = rep; if (!tab.filter) tab.report = tab.report || rep; }

        if (!me.reportInfo) return;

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

        var totalRow = {
            route: l('ИТОГО'), terminals: '',
            buses: tB, trips: tT, plan: tP, diff: tT - tP,
            pct: tP ? Math.round(tT * 1000 / tP) / 10 : null,
            isTotal: true
        };
        me.summaryStore.loadData(rows.concat([totalRow]));

        me.reportInfo.update('<div class="pt3-status-inner">' +
            l('Объектов') + ': ' + (rep.vehicles_total || 0) +
            ' · ' + l('На маршруте') + ': ' + (rep.vehicles_with_reads || 0) +
            ' · <span class="pt3-unused-link" data-unused="1">' +
            l('Не задействованы') + ': ' + (rep.vehicles_no_reader || 0) + '</span>' +
            '</div>');
        me.bindUnusedClick();

        if (rows.length) {
            me.summaryGrid.getSelectionModel().select(0);
            me.selectRoute(rows[0].route);
        }
    },

    selectRoute: function (routeName) {
        var me = this;
        var src = me.viewReport || me.report;
        if (!src) return;
        var route = null;
        Ext.each(src.routes, function (r) { if (r.route === routeName) { route = r; return false; } });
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
        var src = me.viewReport || me.report;
        if (!src) return;
        var route = null;
        Ext.each(src.routes, function (r) { if (r.route === me.selectedRoute) { route = r; return false; } });
        if (!route) return;
        var bus = null;
        Ext.each(route.details || [], function (b) { if (b.plate === plate) { bus = b; return false; } });

        me.legsGrid.setTitle(l('Рейсы') + ' · ' + plate + ' · ' + route.route);
        if (!bus || !bus.legs) { me.legsStore.loadData([]); return; }

        var rows = [];
        Ext.each(bus.legs, function (leg) {
            var stops = leg[3] || null;
            var sRows = [], passed = 0, total = 0;
            if (stops) {
                total = stops.length;
                Ext.each(stops, function (st) {
                    var ok = !!st[2];
                    if (ok) passed++;
                    sRows.push({
                        tag: st[0], name: st[1],
                        time: ok ? me.minutesLabel(st[2]) : '',
                        ok: ok, rowCls: ok ? 'pt3-stop-ok' : 'pt3-stop-miss',
                        mark: ok ? '✓' : '—'
                    });
                });
            }
            var prevFirst = leg[4] || 0, depTs = leg[7] || leg[5] || 0, arrTs = leg[6] || 0;
            var depS = depTs ? me.minutesLabel(depTs) : leg[1];
            var arrS = arrTs ? me.minutesLabel(arrTs) : leg[2];
            rows.push({
                route: route.route, plate: plate,
                from: leg[0] === 'A' ? route.t1 : route.t2,
                to: leg[0] === 'A' ? route.t2 : route.t1,
                dep: depS, arr: arrS,
                minutes: me.minutesBetween(depS, arrS),
                stops: sRows, hasStops: !!stops,
                stopsText: stops ? ((passed === total ? '✓ ' : '⚠ ') + passed + ' / ' + total) : '',
                stopsHead: ''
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

// ---------------------------------------------------------------------------
// Самозапуск: сборка PILOT d9a3aa6f84 (24.12.2026) вызывает Ext.create для
// 'Store.passenger_transit.Module' раньше, чем Ext.Loader успевает загрузить
// этот файл, и создание падает с «c is not a constructor». Как только скрипт
// загрузился и класс определён — создаём модуль и добавляем вкладку сами.
// ---------------------------------------------------------------------------
(function () {
    var tries = 0;
    function pt3Boot() {
        if (window.__pt3Started) return;
        if (!window.skeleton || !window.skeleton.navigation) return;
        if (!Ext.ClassManager.get('Store.passenger_transit.Module')) return;
        try {
            window.__pt3Started = true;
            var inst = Ext.create('Store.passenger_transit.Module');
            inst.initModule();
            window.__pt3Instance = inst;
        } catch (e) {
            window.__pt3Started = false;
            if (window.console && console.warn) console.warn('passenger_transit self-start', e);
        }
    }
    try { Ext.onReady(pt3Boot); } catch (e) {}
    var pt3Timer = setInterval(function () {
        tries++;
        pt3Boot();
        if (window.__pt3Started || tries > 40) clearInterval(pt3Timer);
    }, 500);
})();
