# ViCare Heat Pump Card

A Home Assistant Lovelace card for Viessmann heat pumps (ground and air source) connected through the built-in **ViCare** integration. It draws the refrigerant circuit the way the heat pump's own service display does, lets you scrub and play back the history, and shows the operating point in a **log p-h diagram** with an indicative health check.

**[Try the live demo](https://fraatti.github.io/vicare-heatpump-card/demo/)** in your browser, no Home Assistant needed: a synthetic Vitocal 333-G with a 24-hour history and snapshots of real units. Examples: [air source in defrost](https://fraatti.github.io/vicare-heatpump-card/demo/?source=air&phase=defrost), [two heating circuits](https://fraatti.github.io/vicare-heatpump-card/demo/?circuits=2&circuit2=floor&mixer2=1), [failed high pressure sensor](https://fraatti.github.io/vicare-heatpump-card/demo/?cycle=30&fault=hp).

*Suomenkielinen ohje on alempana.*

![Card: ground source heat pump with a borehole](images/card.png)

![Card: air source heat pump in hot water mode](images/air-source.png)

![log p-h diagram enlarged, with isentropes, vapour quality, point 2s and the explanation of the picked point](images/log-ph.png)

<img src="images/phone.png" width="320" alt="Card on a phone: the refrigerant circuit on top, the house side mirrored below">

## Features

- **Refrigerant circuit**: hot gas and suction gas (temperature and pressure), liquid line, condensing (tc) and evaporating (t0) temperatures, subcooling, superheat, heating water and brine temperatures. Pipes are coloured by temperature and moving dots show the flow while the pumps and the compressor run.
- **Heat exchangers**: the condenser shows desuperheating, condensing and subcooled liquid, the evaporator boiling and superheating. The zone heights follow the measured superheat and subcooling.
- **Heating circuit, hot water cylinder and brine loop** on wide cards: floor heating loop (or radiators), a second heating circuit when the device has one, the cylinder with its coil and a stratification estimate from the single top sensor, the brine pump and loop. A DHW circulation pump is drawn only if its history shows that it has run.
- **Air source heat pumps**: an outdoor unit with the finned coil and the fan instead of the brine loop, and a 4-way valve. In defrost (and active cooling) the valve reverses the cycle: the hot gas goes to the outdoor coil, the fan stops and the heat is taken from the water. Preparing defrost and passive defrost (fan only) are shown too.
- **Speeds**: compressor speed (%, rps, Hz or rpm; also drawn in the trend), expansion valve opening, fan, brine and circulation pump speeds are shown when available, and the flow animations and pumps run faster or slower with them.
- **Operating state**: heating, hot water, preparing, pause, defrost or off.
- **Trends**: temperatures and pressures with a band for every run. Drag across the chart or use the slider to see the circuit at any moment, step a day back or forward, play the history (1, 2 or 5 min/s) or enlarge the charts to read every value at the cursor.
- **Units without a high pressure sensor** (e.g. Vitocal 250-A, 252-A, 200-A, 222-S): the condensing temperature is estimated from the liquid line and the supply water and marked with ≈; the checks that depend on it are left out.
- **log p-h diagram** with the cycle points, the source and supply temperature levels, isotherms, isentropes, density and vapour quality lines (each can be switched on and off), the ideal compression end point 2s, a point table, an energy balance with the cycle COP and the compressor's isentropic efficiency, and a health check (superheat, subcooling, hot gas temperature, approaches, ΔT, efficiency). Hover over or tap the chart for an explanation of each point, line and region with the values at that spot; ⓘ opens a short guide and the chart can be enlarged. Air source units are checked against outdoor air; defrost and cooling are not assessed, and the check waits for operation to settle after a defrost.
- **Pressure sensor check**: a drifting pressure transmitter gives believable but wrong readings and usually no fault code, while the condensing and evaporating temperatures, superheat, subcooling and the health check all go wrong. The card flags a high or low pressure reading that is physically impossible (condensing below the supply water or the liquid line, evaporating above the brine or outdoor air or the suction gas) while the compressor has run at least the settling time, names the suspect sensor and leaves out the checks that depend on it.
- **Logbook** (optional): the heat pump's own event log, kept in a CSV file and shown in the card and on the timeline. Vitotronic 200 (WO1C) units (Vitocal 300-G, 333-G, older 200-S/222-S) have a real logbook. Newer units (Vitocal 250-A, 252-A, 200-A, 151-A, newer 222-S) have none; for them the script logs the status, info, service and fault messages (S.125 heating, S.128 defrost, S.115 valve to hot water …) as they appear, with the unit's own time stamps.
- **Disabled sensors**: most refrigerant sensors of the ViCare integration are disabled by default. For an administrator the card lists the disabled ones it would use and enables them with one button.
- No entity IDs to set up: entities are found from the ViCare integration's own sensor keys. English, Finnish, Swedish and German, light and dark themes, phone layout.

<!-- ha-marketplace:exclude-start -->
## Installation

### Marketplace (Home Assistant 2026.11 and newer)

1. Settings → **Marketplace** → *Add from link* → this repository's URL (`https://github.com/fraatti/vicare-heatpump-card`). Adding a repository by link asks you to connect GitHub once.
2. Open **ViCare Heat Pump Card**, choose *Install* and reload the browser. Updates appear like any other update.

### HACS (Home Assistant before 2026.11)

1. HACS → ⋮ → *Custom repositories* → add this repository's URL, type **Dashboard**.
2. Install **ViCare Heat Pump Card** and reload the browser.

### Manual

1. Copy `dist/vicare-heatpump-card.js` to `/config/www/vicare-heatpump-card.js`.
2. Settings → Dashboards → ⋮ → *Resources* → *Add resource*: URL `/local/vicare-heatpump-card.js?v=1`, type *JavaScript module*. Raise the `v` number after every update.
3. Reload the browser.
<!-- ha-marketplace:exclude-end -->

## Configuration

```yaml
type: custom:vicare-heatpump-card
refrigerant: R410A       # R410A, R32, R290, R134a, R407C, R452B, R454B, R454C
hours: 24                # 1–168; the 6 h / 24 h / 48 h buttons change it on the fly
```

**Where the settings are:** open the dashboard, choose ✏️ *Edit dashboard* (top right), then click the card (or *Edit* in its ⋮ menu). The visual editor shows every option below with its default; *Sensors* lets you pick an entity for any role, and *Show code editor* switches to YAML. The card's language follows your Home Assistant profile (Profile → Language) unless *Language* is set on the card.

| Option | Default | Description |
|---|---|---|
| `device_id` | first ViCare heat pump | Device to show |
| `extra_devices` | – | More ViCare devices whose sensors are used, e.g. the outdoor unit of a split system. Other heat pump devices of the same ViCare account are used automatically for sensors the main device lacks |
| `title` | "Heat pump" | Card title |
| `refrigerant` | `R410A` | `R410A`, `R32`, `R290`, `R134a`, `R407C`, `R452B`, `R454B` or `R454C`. Used for tc, t0 and the log p-h diagram; check the rating plate |
| `pressure_type` | `absolute` | How the pressure sensors read: `absolute` (bar a, as ViCare reports) or `gauge` (bar g, above atmospheric pressure; most pressure transmitters of other makes). A wrong choice shifts tc and t0, and with them superheat and subcooling, by several kelvin (R410A: about 2 K at 35 °C and 4 K at −2 °C; R290 and R134a even more) |
| `hours` | `24` | Trend length |
| `language` | `auto` | Card language: `auto` (Home Assistant's language), `en`, `fi`, `sv`, `de` |
| `collector` | `auto` | Ground source collector drawn right of the evaporator: `auto` (a neutral brine loop; ViCare does not report the collector type), `borehole` (a borehole with a U-tube below the ground line) or `horizontal` (a horizontal loop meandering in the ground; the brine labels read *from / to ground*). No effect for air source units. |
| `min_layout` | `narrow` | Smallest diagram layout: `narrow` (two rows, whenever the full view does not fit, below about 640 px: the refrigerant circuit on top and the house side with the valve, cylinder, buffer and circuits mirrored below it), `mid` (one row: the cylinder, the heating circuits only as pipe ends) or `full`. The card still uses a larger layout when it is wide enough. |
| `source` | `auto` | Heat source: `ground` (brine loop) or `air` (outdoor unit). `auto` picks air when there is no brine return sensor and no brine pump |
| `heating_circuit` | `floor` | `floor` (floor heating loop) or `radiators` |
| `buffer` | `auto` | Buffer cylinder between the heat pump and the heating circuit: `auto` (drawn if a buffer temperature sensor exists), `yes`, `no` |
| `mixer` | `false` | Mixing valve (shunt) in the heating circuit |
| `heating_circuit_2` | `auto` | Second heating circuit: `auto` (drawn as radiators if the device has a second supply temperature or circulation pump, i.e. ViCare entities ending in `_2`), `none`, `floor`, `radiators`. The two circuits are drawn one above the other and take their water from the same buffer outlet or supply pipe |
| `mixer_2` | `false` | Mixing valve in the second heating circuit |
| `circuit_name` / `circuit_name_2` | – | Names shown on the circuits instead of "Floor heating" / "Radiators" (or "Heating circuit 1" / "Heating circuit 2" when two circuits are drawn) |
| `heater` | `auto` | Electric flow-through heater after the condenser: `auto` (drawn if the `heater` sensor is set), `yes`, `no` |
| `show_logbook` / `log_markers` | `true` | Logbook text list / logbook markers on the timeline |
| `cold_water` | `10` | Cold mains water temperature for the cylinder estimate |
| `show_trend`, `show_info` | `true` | Parts of the card (the history is loaded also with the trend hidden: the log p-h "last run" and the pressure sensor check need it) |
| `logbook_entity` | auto | The logbook sensor of `examples/vicare_logbook.py`; found automatically when there is one |
| `steady_minutes` | `5` / `7` | Minutes from compressor start (or from the end of a defrost) before the health check. Default 5 min for a ground source unit and 7 min for an air source unit |
| `entities` | – | Use your own entity for any role, e.g. `entities: { hot_gas_p: sensor.my_pressure }`. Also in the visual editor under *Sensors*. The card works without the ViCare integration when the roles are set here. |

Roles: `hot_gas_t`, `hot_gas_p`, `suction_t`, `suction_p`, `liquid_t`, `subcooling`, `superheat`, `eev`, `compressor`, `comp_speed`, `phase`, `starts`, `sec_supply`, `sec_return`, `circ_pump`, `circ_pump_speed`, `dhw_charging`, `dhw_top`, `dhw_circ`, `buffer_t`, `circ_supply`, `mixer`, `circ_supply_2`, `circ_pump_2`, `circ_pump_speed_2`, `mixer_2`, `heater`, `pri_supply`, `pri_return`, `pri_pump`, `fan`, `outside`, `power`, `cop_heating`, `cop_dhw`, `cop_total`. `comp_speed` is found automatically on inverter units: the speed (`compressor_speed`, Hz = revolutions per second, on units that report it, once the ViCare integration has this sensor) or else the modulation (`compressor_modulation`, %); fixed-speed units such as the Vitocal 333-G have none. Your own sensor may give the speed in rps (newer Viessmann units over Optolink/open3e, Vaillant via ebusd, Daikin via ESPAltherma), Hz (inverter frequency: NIBE, Panasonic/HeishaMon, Mitsubishi) or rpm; the unit is taken from the sensor. When set, the speed is drawn in the trend below the pressures. `circ_supply_2` and `circ_pump_2` are the second heating circuit's supply temperature and circulation pump (the second ViCare entity of the same kind, e.g. `sensor.…_supply_temperature_2`). `circ_pump_speed`, `circ_pump_speed_2`, `mixer`, `mixer_2`, `heater`, `fan` (fan speed %), `eev` (expansion valve opening %) and `power` (input power of the unit from your own meter, W or kW; shown in the header, hidden when not set) are not provided by the ViCare integration; point them to your own sensors if you have them. Each heating circuit is coloured by its own supply temperature; a circuit without a supply sensor is drawn in the colour of the water it takes (buffer top or heat pump supply).

**Sensors from other sources** (Optolink, open3e, ESPHome, Modbus): on/off roles (`compressor`, `circ_pump`, `circ_pump_2`, `dhw_circ`, `dhw_charging`) accept `on`/`off`, `1`/`0`, `true`/`false`, `open`/`closed` or a number (non-zero is on). `dhw_charging` (the diverter valve) may also be a position: `Warmwasser`, `WW`, `DHW`, `domesticHotWater` or `hot water` means hot water, anything else heating. Pressures in kPa, hPa, mbar, MPa, Pa or psi are converted to bar from the sensor's unit. A pressure above the refrigerant's critical pressure is a wrong scale (e.g. 0.1 bar steps reported as bar): the card says so and does not use it.

### Other heat pumps (without ViCare)

The card is made for Viessmann heat pumps, but it can draw any ground or air source heat pump whose sensors are in Home Assistant (for example through myUplink, Modbus, ESPHome, Optolink or your own logger). Nothing is found automatically: set each role yourself.

1. Install and add the card as above.
2. Set the unit's `refrigerant`, `source` (`ground` or `air`), `pressure_type` (`absolute` or `gauge`; most transmitters read gauge, bar g) and the heat distribution (`heating_circuit`, `buffer`, `mixer`, `heating_circuit_2`, `collector`).
3. In the visual editor under *Sensors*, or with `entities:` in YAML, pick an entity for each role your unit provides.

| Needed for | Roles |
|---|---|
| The diagram | `compressor`, `sec_supply`, `sec_return`, and `pri_supply` + `pri_return` (ground source) or `outside` (air source) |
| Refrigerant circuit temperatures | `hot_gas_t`, `suction_t`, `liquid_t` |
| log p-h, superheat, subcooling, the health check and the pressure sensor check | `suction_p` (low pressure) and `hot_gas_p` (high pressure) |
| Hot water runs | `dhw_charging` (diverter valve position or hot water charging state), `dhw_top` |
| Optional | `comp_speed`, `eev`, `pri_pump`, `circ_pump`, `power`, `starts`, `buffer_t`, `circ_supply`, `heater`, `cop_heating`, … |

Without `hot_gas_p` the condensing temperature is estimated from the liquid line and the supply water and marked with ≈; without `suction_p` the evaporating temperature, superheat and the log p-h diagram are left out. If tc and t0 look several kelvin off (t0 above the brine or below it by much more than usual), check `pressure_type`.

```yaml
type: custom:vicare-heatpump-card
refrigerant: R407C
source: ground
collector: borehole
pressure_type: gauge
entities:
  compressor: binary_sensor.hp_compressor
  sec_supply: sensor.hp_supply_temperature
  sec_return: sensor.hp_return_temperature
  pri_supply: sensor.hp_brine_in
  pri_return: sensor.hp_brine_out
  hot_gas_t: sensor.hp_discharge_temperature
  suction_t: sensor.hp_suction_temperature
  liquid_t: sensor.hp_liquid_line_temperature
  suction_p: sensor.hp_low_pressure
  hot_gas_p: sensor.hp_high_pressure
  dhw_charging: sensor.hp_diverter_valve
  dhw_top: sensor.hp_hot_water_temperature
  outside: sensor.outdoor_temperature
```

Only with ViCare: automatic detection and the list of disabled sensors; the operating phases (preparing, pause, defrost, cooling), which come from ViCare's compressor phase; and the logbook script. A `phase` sensor of your own works if it reports the same values (`preparing`, `heating`, `pause`, `cooling`, `preparing-defrost`, `defrost`, `passive-defrost`, `off`); without it the card follows the compressor alone, so an air source unit shows no defrost.

Most refrigerant circuit sensors of the ViCare integration are **disabled by default**. The card lists them under the diagram; an administrator can enable them there with *Enable* (Home Assistant reloads the integration about 30 seconds later). Or open the device page, choose *+ N entities not shown* and enable them there. Sensors the device does not have are listed separately.

## Optional extras (`examples/`)

Copy the packages to `/config/packages` (`homeassistant: packages: !include_dir_named packages` in `configuration.yaml`). The entity IDs are those of a Vitocal 333-G (`cu401b_g_*`); change them for your unit.

| File | What it does |
|---|---|
| `packages/heatpump_tc_t0.yaml` | tc and t0 as sensors (history and statistics) |
| `packages/heatpump_weekly.yaml` | Weekly means during runs, run lengths and runtimes, kept in long-term statistics |
| `packages/heatpump_logbook.yaml` + `vicare_logbook.py` | Keeps the device logbook (`/config/vicare_logbook.csv`) and notifies about unusual entries. On units without a logbook it logs the device messages instead (fault and service messages are notified, also when they clear). Uses the ViCare integration's own token, which is never printed or stored; 48 API calls a day. Message times are taken as UTC and shown in Home Assistant's time zone. Copy `vicare_codes.json` next to the script for the texts of about 1 850 message codes (from [open3e](https://github.com/open3e/open3e), Apache-2.0) |
| `heatpump-dashboard.yaml` | Example dashboard with the card, the packages and history views |

## Development

`demo/index.html` (online: https://fraatti.github.io/vicare-heatpump-card/demo/) shows the card without Home Assistant. It has a synthetic Vitocal 333-G with a 24-hour history (`demo/mock.js`) and snapshots of real units from [PyViCare](https://github.com/openviess/PyViCare)'s test data (Apache-2.0): Vitocal 250-A, 252-A, 222-S, 200-A (two ViCare devices), 300-G and 333-G. `tools/make_demo_models.py` rebuilds `demo/models.js` from those files. Open the page directly or through any local web server; URL parameters: `model`, `lang`, `source`, `phase`, `buffer`, `mixer`, `circuit`, `heater`, `split`, and for a second heating circuit `circuits=2` (adds `supply_temperature_2` and `circulation_pump_2` to the synthetic unit), `circuit2` (`floor`, `radiators`, `none`), `mixer2=1`, `name1`, `name2`, and `fault=hp` or `fault=lp` (a failed pressure transmitter), `fault=scale` (suction pressure in 0.1 bar steps), `collector=borehole|horizontal`, `dhw=1` (each run ends with hot water), `refrigerant` (e.g. `R454B`), `logbook=1` (a logbook sensor with starts, stops and one unusual entry), `onoff=num` or `onoff=text` (on/off states as 1/0 or the diverter valve as "Warmwasser"/"Heizen") with `cycle=<minutes>` (where "now" is in the synthetic 90-minute cycle, e.g. 30 running, 89 stopped, which is not checked).

## Limitations

- ViCare is cloud polled; values change every minute or two and short "unavailable" gaps are bridged.
- History goes back as far as the recorder keeps it (10 days by default).
- The health check limits are general guidance for ground and air source heat pumps, not manufacturer values, and it is no substitute for service.
- Tested in use with a Vitocal 333-G (CU401B_G, R410A); air source models only with the API snapshots above. Feedback from other models is welcome; please attach your ViCare diagnostics file to an issue.

Refrigerant properties were generated with [CoolProp](http://www.coolprop.org/).

---

## Suomeksi

Kortti näyttää Viessmann-lämpöpumpun kylmäainepiirin samaan tapaan kuin laitteen oma huoltonäyttö. Siinä on lisäksi lattialämmitys, käyttövesivaraaja ja liuospiiri, trendit, historian kelaus ja toisto sekä log p-h -piirros, jossa on suuntaa antava arvio toiminnasta. Kortti käyttää ViCare-integraation omia tietoja ja tunnistaa anturit itse.

**[Kokeile demoa selaimessa](https://fraatti.github.io/vicare-heatpump-card/demo/?lang=fi)** ilman Home Assistantia.

**Asennus**
1. Asetukset → *Marketplace* → *Add from link* → tämän repositorion osoite (Home Assistant 2026.11 alkaen; vanhemmissa HACS → ⋮ → *Custom repositories*, tyyppi *Dashboard*). Tai kopioi `dist/vicare-heatpump-card.js` kansioon `/config/www/` ja lisää resurssi `/local/vicare-heatpump-card.js?v=1` (JavaScript-moduuli).
2. Ota käyttöön kylmäainepiirin anturit (kuumakaasu, imukaasu, nestelinja, alijäähdytys, tulistus). Kortti luettelee käytöstä poistetut anturit, ja ylläpitäjä voi ottaa ne käyttöön kortin *Ota käyttöön* -napista. Laitteelta puuttuvat anturit kortti listaa erikseen.
3. Lisää kortti kortinvalitsimesta (*ViCare Heat Pump Card*).

**Asetukset** löytyvät kortin omasta editorista: avaa kojelauta, valitse oikeasta yläkulmasta ✏️ *Muokkaa kojelautaa* ja napsauta korttia (tai kortin ⋮-valikosta *Muokkaa*). Visuaalinen editori näyttää kaikki asetukset oletusarvoineen (asetusten selitykset ovat englanninkielisessä taulukossa); *Anturit*-kohdasta voi valita minkä tahansa roolin entiteetin, ja *Näytä koodieditori* vaihtaa YAML-muotoon. Kortin kieli seuraa Home Assistantin profiilin kieltä (Profiili → Kieli), ellei kortille ole valittu *Kieli*-asetusta (`language: fi`).

**Käyttö**
- Raahaa kuvaajaa tai liukusäädintä, niin kaavio näyttää valitun hetken. ‹ ja › vaihtavat päivää, ▶ toistaa historiaa, ⤢ suurentaa kuvaajat ja näyttää lukemat kohdistimen kohdalla, *Nyt* palaa nykyhetkeen.
- *log p-h* avaa kiertoprosessin piirroksen ja arvion, kun kompressori on käynyt vakiintumisajan (maalämpöpumpulla 5, ilmalämpöpumpulla 7 minuuttia; asetus `steady_minutes`). Piirroksessa on isotermit, isentroopit, tiheys- ja höyrypitoisuuskäyrät (valittavissa), ihannepuristuksen piste 2s, energiatase, kierron COP ja kompressorin hyötysuhde. Kun viet hiiren tai napautat kohtaa, alle tulee selitys ja kohdan arvot; ⓘ avaa lyhyen lukuohjeen, ja piirroksen voi suurentaa.

**Mallit ilman korkeapaineanturia** (esim. Vitocal 250-A, 252-A, 200-A, 222-S): lauhtumislämpötila arvioidaan nestelinjan ja menoveden lämpötilasta ja merkitään ≈-merkillä; siitä riippuvat kohdat jätetään arviosta pois.

**Paineanturin vika.** Ryöminyt painelähetin antaa uskottavan näköisiä mutta vääriä lukemia, eikä vikakoodia yleensä tule; tc, t0, tulistus, alijäähdytys ja arvio menevät kaikki pieleen. Kortti ilmoittaa, jos korkea- tai matalapaineen lukema on fysikaalisesti mahdoton (lauhtuminen menovettä tai nestelinjaa kylmempänä, höyrystyminen liuosta, ulkoilmaa tai imukaasua lämpimämpänä). Tarkistus tehdään vain vakiintuneessa käynnissä: kompressorin on käytävä vähintään vakiintumisaika (maalämpö 5 min, ilma 7 min), ja ehdon on täytyttävä myös 5 minuuttia aiemmin. Kortti kertoo, kumpi anturi on epäilty ja jättää siitä riippuvat kohdat arviosta pois.

**Ilma-vesilämpöpumppu.** Asetuksella `source: air` (tai automaattisesti, jos liuoksen paluuanturia ja liuospumppua ei ole) liuospiirin tilalle piirretään ulkoyksikkö, lamellipatteri, puhallin ja 4-tieventtiili. Sulatuksessa venttiili kääntää kierron: kuumakaasu menee ulkoyksikön patteriin, puhallin pysähtyy ja lämpö otetaan vedestä.

**Nopeudet.** Kompressorin nopeus (%, rps, Hz tai rpm; myös trendissä), paisuntaventtiilin avaus, puhaltimen sekä liuos- ja kiertovesipumpun nopeus näytetään, jos anturi on, ja virtausanimaatiot nopeutuvat tai hidastuvat niiden mukaan.

**Lämmönjako.** Asetuksissa valitaan lattialämmitys tai patterit, puskurivaraaja (`buffer`), shuntti (`mixer`) ja sähkövastus (`heater`). Toinen lämmityspiiri (`heating_circuit_2`, `mixer_2`) piirretään ensimmäisen alle, kun laitteella on toinen menovesianturi tai kiertovesipumppu (`_2`-loppuiset entiteetit), tai kun piirin tyyppi valitaan asetuksista. Kumpikin piiri värittyy oman menovetensä mukaan, ja piireille voi antaa nimet (`circuit_name`, `circuit_name_2`). Osiosta *Anturit* jokaisen arvon voi vaihtaa omaan entiteettiin, myös ilman ViCare-integraatiota.

**Keruu.** Maalämpöpumpulle voi valita asetuksista *Keruu (maalämpö)*: *Lämpökaivo* piirtää porareiän ja U-putken maanpinnan alle, *Vaakakeruu* maahan upotetun mutkittelevan keruuputken (silloin lämpötilat ovat *Maasta* ja *Maahan*). Oletus on neutraali liuospiiri, koska ViCare ei kerro keruutapaa.

**Näkymä puhelimella ja kapeassa sarakkeessa.** Kun täysi näkymä ei mahdu (alle noin 640 px), kortti piirtää kaavion kahteen kerrokseen: ylhäällä kylmäainepiiri, alla vaihtoventtiili, käyttövesivaraaja, puskuri ja lämmityspiirit. Teksti pysyy luettavan kokoisena, ja kortti vain kasvaa korkeammaksi.

**Muut lähteet (Optolink, open3e, ESPHome).** Päällä/pois-roolit (kompressori, pumput, käyttövesilataus) hyväksyvät myös arvot `1`/`0`, `true`/`false` ja `open`/`closed`. Käyttövesilataukseksi (vaihtoventtiili) käy myös asento, esimerkiksi `Warmwasser` tai `domesticHotWater`; muu arvo tarkoittaa lämmitystä. Paineet muunnetaan bareiksi sensorin yksiköstä (kPa, MPa, psi …). Jos paine on yli kylmäaineen kriittisen paineen, mittakaava on väärä (esim. 0,1 barin askelin), jolloin kortti kertoo siitä eikä käytä arvoa.

**Muut lämpöpumppumerkit (ilman ViCarea).** Kortti on tehty Viessmannille, mutta sillä voi piirtää minkä tahansa maa- tai ilmalämpöpumpun, jonka anturit ovat Home Assistantissa (esim. myUplink, Modbus, ESPHome, Optolink tai oma loggeri). Mitään ei tunnisteta automaattisesti:
1. Asenna ja lisää kortti kuten yllä.
2. Valitse asetuksista kylmäaine, lähde (maa/ilma), paineiden tyyppi (absoluuttinen tai ylipaine; useimmat paineanturit näyttävät ylipainetta, bar g) sekä lämmönjako ja keruu.
3. Valitse osiossa *Anturit* (tai YAMLissa `entities:`) entiteetti jokaiselle kohdalle, jonka pumppu antaa.

Vähintään tarvitaan kompressori päällä/pois, menovesi ja paluuvesi sekä liuos sisään ja ulos (maalämpö) tai ulkolämpötila (ilmalämpö). Kylmäainepiiriin tarvitaan kuumakaasu, imukaasu ja nestelinja. Log p-h -piirros, tulistus, alijäähdytys, arvio ja paineanturin tarkistus vaativat lisäksi matala- ja korkeapaineen. Käyttövesijaksot tunnistetaan vaihtoventtiilin tai käyttövesilatauksen tilasta. Ilman korkeapainetta lauhtumislämpötila arvioidaan (≈), ilman matalapainetta tulistus ja log p-h jäävät pois. Jos tc ja t0 näyttävät usean asteen väärää, tarkista paineiden tyyppi (`pressure_type`). YAML-esimerkki on englanninkielisessä osiossa.

Vain ViCarella toimivat anturien automaattinen tunnistus, käytöstä poistettujen anturien lista, käyntivaiheet (esivalmistelu, tauko, sulatus, jäähdytys) ja tapahtumaloki. Oma vaiheanturi toimii, jos se antaa samat arvot (`preparing`, `heating`, `pause`, `cooling`, `preparing-defrost`, `defrost`, `passive-defrost`, `off`); muuten kortti seuraa pelkkää kompressoria, eikä ilmalämpöpumpun sulatus näy.

**Lisäosat** (`examples/`): tc/t0-anturit, viikkotilastot, tapahtumaloki ja valmis kojelauta. Tapahtumaloki toimii Vitotronic 200 (WO1C) -koneissa (300-G, 333-G, vanhemmat 200-S/222-S) laitteen omasta lokista; uudemmissa (250-A, 252-A, 200-A, 151-A) skripti kirjaa laitteen tila-, info-, huolto- ja vikaviestit (esim. S.125 lämmitys, S.128 sulatus) niiden ilmestyessä. Kopioi `vicare_codes.json` skriptin viereen, niin noin 1 850 koodille tulee selitys (yleisimmät suomeksi, muut englanniksi). Entiteetti-ID:t ovat Vitocal 333-G:n; vaihda ne omaan laitteeseen sopiviksi.

Split-mallin sisä- ja ulkoyksikkö näkyvät ViCaressa kahtena laitteena; kortti yhdistää niiden anturit itse, tai ulkoyksikön voi valita asetuksesta *Muut laitteet*.

Arvion rajat ovat yleisiä ohjearvoja maa- ja ilmalämpöpumpuille, eivät valmistajan arvoja, eikä arvio korvaa huoltoa.

## Svenska

Kortet visar Viessmann-värmepumpens köldmediekrets på samma sätt som aggregatets egen servicedisplay. Dessutom visas golvvärme eller radiatorer, varmvattenberedare och köldbärarkrets (eller utedel), trender, uppspelning av historiken och ett log p-h-diagram med en vägledande bedömning av driften. Kortet använder den inbyggda ViCare-integrationens data och hittar givarna själv. Språket följer Home Assistants språkinställning.

**[Prova demon i webbläsaren](https://fraatti.github.io/vicare-heatpump-card/demo/?lang=sv)** utan Home Assistant.

**Två värmekretsar.** En andra värmekrets (`heating_circuit_2`, `mixer_2`) ritas under den första när aggregatet har en andra framledningsgivare eller cirkulationspump (entiteter som slutar på `_2`), eller när kretsens typ väljs i inställningarna. Varje krets färgas efter sin egen framledningstemperatur, och kretsarna kan få egna namn (`circuit_name`, `circuit_name_2`).

**Installation**
1. Inställningar → *Marketplace* → *Add from link* → det här repositoriets adress (Home Assistant 2026.11 och senare; i äldre versioner HACS → ⋮ → *Custom repositories*, typ *Dashboard*). Eller kopiera `dist/vicare-heatpump-card.js` till `/config/www/` och lägg till resursen `/local/vicare-heatpump-card.js?v=1` (JavaScript-modul).
2. Aktivera köldmediekretsens givare (hetgas, suggas, vätskeledning, underkylning, överhettning); de flesta är inaktiverade från början. Kortet listar de inaktiverade givarna och en administratör kan aktivera dem med knappen *Aktivera*. Givare som aggregatet saknar listas separat.
3. Lägg till kortet från kortväljaren (*ViCare Heat Pump Card*).

**Inställningar** finns i kortets egen editor: öppna instrumentpanelen, välj ✏️ *Redigera instrumentpanel* uppe till höger och klicka på kortet (eller *Redigera* i kortets ⋮-meny). Den visuella editorn visar alla inställningar med sina standardvärden; under *Givare* kan du välja en entitet för varje roll, och *Visa kodredigerare* växlar till YAML. Kortets språk följer språket i Home Assistant-profilen (Profil → Språk) om inte *Språk* är valt på kortet (`language: sv`).

**Loggbok** (`examples/`): skriptet `vicare_logbook.py` sparar aggregatets loggbok, eller på nyare modeller dess status-, info-, service- och felmeddelanden. Lägg till `--lang sv` i kommandot för svenska texter.

**Tryckgivarfel.** En drivande tryckgivare ger rimliga men felaktiga värden och oftast ingen felkod. Kortet varnar när hög- eller lågtrycket är fysikaliskt omöjligt under en stabil körning, anger vilken givare som är misstänkt och utelämnar kontrollerna som beror på den.

Bedömningens gränser är allmänna riktvärden för berg- och luftvärmepumpar, inte tillverkarens värden, och ersätter inte service.

**Andra värmepumpar (utan ViCare).** Kortet kan rita vilken berg- eller luft/vattenvärmepump som helst vars givare finns i Home Assistant (t.ex. myUplink, Modbus, ESPHome). Inget hittas automatiskt: välj köldmedium, källa och trycktyp, och välj en entitet för varje roll under *Givare* (eller `entities:` i YAML). Minst behövs kompressor, framledning, retur och köldbärare in/ut (eller utetemperatur), samt hetgas, suggas och vätskeledning; log p-h, överhettning, underkylning och bedömningen kräver även låg- och högtryck. Exempel i YAML finns i det engelska avsnittet. Driftfaserna (t.ex. avfrostning) och loggboken fungerar bara med ViCare.

## Deutsch

Die Karte zeigt den Kältekreis einer Viessmann-Wärmepumpe so wie das Servicedisplay des Geräts. Dazu kommen Fußbodenheizung oder Heizkörper, Warmwasserspeicher und Solekreis (oder Außeneinheit), Trends, Wiedergabe des Verlaufs und ein log p-h-Diagramm mit einer orientierenden Bewertung des Betriebs. Die Karte nutzt die Daten der integrierten ViCare-Integration und findet die Sensoren selbst. Die Sprache folgt der Spracheinstellung von Home Assistant.

**[Demo im Browser ausprobieren](https://fraatti.github.io/vicare-heatpump-card/demo/?lang=de)** ohne Home Assistant.

**Zwei Heizkreise.** Ein zweiter Heizkreis (`heating_circuit_2`, `mixer_2`) wird unter dem ersten gezeichnet, wenn das Gerät einen zweiten Vorlaufsensor oder eine zweite Heizkreispumpe hat (Entitäten mit der Endung `_2`) oder wenn der Typ des Kreises in den Einstellungen gewählt ist. Jeder Kreis wird nach seiner eigenen Vorlauftemperatur eingefärbt, und die Kreise können eigene Namen erhalten (`circuit_name`, `circuit_name_2`).

**Installation**
1. Einstellungen → *Marketplace* → *Add from link* → Adresse dieses Repositorys (ab Home Assistant 2026.11; in älteren Versionen HACS → ⋮ → *Custom repositories*, Typ *Dashboard*). Oder `dist/vicare-heatpump-card.js` nach `/config/www/` kopieren und die Ressource `/local/vicare-heatpump-card.js?v=1` (JavaScript-Modul) hinzufügen.
2. Die Sensoren des Kältekreises aktivieren (Heißgas, Sauggas, Flüssiggas, Unterkühlung, Überhitzung); die meisten sind standardmäßig deaktiviert. Die Karte listet die deaktivierten Sensoren auf, ein Administrator kann sie mit *Aktivieren* einschalten. Sensoren, die das Gerät nicht hat, werden getrennt aufgeführt.
3. Die Karte über die Kartenauswahl hinzufügen (*ViCare Heat Pump Card*).

**Einstellungen** stehen im Editor der Karte: Dashboard öffnen, oben rechts ✏️ *Dashboard bearbeiten* wählen und die Karte anklicken (oder *Bearbeiten* im ⋮-Menü der Karte). Der visuelle Editor zeigt alle Optionen mit ihren Standardwerten; unter *Sensoren* lässt sich jeder Rolle eine Entität zuweisen, *Code-Editor anzeigen* wechselt zu YAML. Die Sprache der Karte folgt dem Home-Assistant-Profil (Profil → Sprache), außer *Sprache* ist an der Karte gesetzt (`language: de`).

**Logbuch** (`examples/`): Das Skript `vicare_logbook.py` speichert das Logbuch des Geräts bzw. bei neueren Modellen die Status-, Info-, Service- und Störungsmeldungen. Für deutsche Texte `--lang de` an den Befehl anhängen.

**Drucksensorfehler.** Ein driftender Drucktransmitter liefert plausibel wirkende, aber falsche Werte und meist keinen Störungscode. Die Karte warnt, wenn Hoch- oder Niederdruck im eingeschwungenen Betrieb physikalisch unmöglich ist, nennt den verdächtigen Sensor und lässt die davon abhängigen Prüfungen weg.

Die Grenzwerte der Bewertung sind allgemeine Richtwerte für Sole/Wasser- und Luft/Wasser-Wärmepumpen, keine Herstellerwerte, und ersetzen keine Wartung.

**Andere Wärmepumpen (ohne ViCare).** Die Karte kann jede Sole- oder Luft/Wasser-Wärmepumpe darstellen, deren Sensoren in Home Assistant vorhanden sind (z. B. myUplink, Modbus, ESPHome). Nichts wird automatisch erkannt: Kältemittel, Quelle und Druckangabe wählen und unter *Sensoren* (oder `entities:` in YAML) jeder Rolle eine Entität zuweisen. Mindestens nötig sind Verdichter, Vorlauf, Rücklauf und Sole ein/aus (bzw. Außentemperatur) sowie Heißgas, Sauggas und Flüssigkeitsleitung; log p-h, Überhitzung, Unterkühlung und die Bewertung brauchen zusätzlich Nieder- und Hochdruck. Ein YAML-Beispiel steht im englischen Abschnitt. Betriebsphasen (z. B. Abtauen) und das Logbuch gibt es nur mit ViCare.

## License

MIT
