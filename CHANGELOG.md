# Changelog

All notable changes to the ViCare Heat Pump Card. Versions follow [semantic versioning](https://semver.org/).

## 1.18.0 – 2026-12-13

### Changed
- When the full diagram does not fit (below about 640 px) the card draws it in two rows (heat pump on top, the house side with the cylinder and heating circuits below), as on a phone, instead of the one-row view that left the heating circuits out as pipe ends. `min_layout: mid` still gives the one-row view.
- The settling time before a run is assessed (`steady_minutes`) now defaults by heat source: 5 min for a ground source unit, 7 min for an air source unit (was 10 min for both). Measured on a Vitocal 333-G, pressures, superheat and subcooling had settled by 3–5 min; an air source unit ramps its compressor and fan and gets a little longer. A value set in the options still wins.

### Added
- Trend: the compressor speed (`comp_speed`) gets its own chart below the pressures when the role is set, in the sensor's unit (%, rps, Hz or rpm; `revolutionsPerSecond`, `1/min` and the like are shown as rps and rpm).
- Every assessment row (superheat, subcooling, hot gas, approaches, ΔT, isentropic efficiency) opens an explanation below it on a tap or click: what the value is, its guide range here and the calculation with the values shown. The clicked row stays where it is (the page scrolls by any shift above it).
- The card's own tooltip replaces the browser's everywhere (buttons, chips, assessment rows, diagram and chart elements): styled like the card, shown quickly on mouse hover and kept inside the card; never on touch, where the explanations open below their row.

### Fixed
- Ground loop: a rounded hairpin also on a phone (was a plain rectangle), and the loop bends smoothly down from the brine-in pipe next to the sensor.
- Final check: the gas pressures stay clear of the pipe with larger text (mid view, narrow cards); on a phone the brine pump no longer touches the brine-in value, the second circuit's name, the mixing valve's label, the pump speed and the bottom row's captions keep clear of pipes, pumps and sensor dots; with larger text the condenser caption gives the liquid line caption room; the run time holds during an "unavailable" gap instead of dropping to 0.
- Follow-ups from an independent check of these fixes: the p-h panel keeps the sensor-fault text when it cannot draw (a rejected pressure scale); a compressor sensor already "off" counts as stopped even while the phase still says heating; changing the window length in the options during a load loads the new length; the axis skips a clock hour that does not exist on the spring DST day instead of shifting the later ticks; 12 h labels get more room; a speed chart flat at 0 has no negative axis.
- Diagram (ground source): the labels line up: supply and brine-in at one height, the hot and suction gas pressures ending level with their pills, tc and t0 halfway between the pipes, subcooling as far from the liquid line as superheat from the suction line; the expansion valve sits under the compressor with its caption centred (it starts at the valve where larger text would reach the liquid line value), the liquid line sensor a little further left and the brine pump on the brine-in pipe next to the evaporator. On a phone the floor heating label no longer sits on its supply pipe.
- The history is loaded also with the trend hidden (`show_trend: false`): the pressure sensor check and the log p-h "last run" need it and silently did nothing.
- Run time (settling, assessment) comes from the history, which bridges short "unavailable" gaps; a failed ViCare poll or an HA restart no longer restarts it and hides faults for the settling time.
- A ground source unit in cooling is no longer assessed as if heating (false "fouled condenser"); a note says why.
- History requests: an older, slower answer no longer overwrites a newer one (quick 48 h → 6 h clicks); an entity newly set to a role loads its history at once.
- Trend time axis on local clock hours (00:00, 03:00 …, with the date at midnight) instead of UTC hours; past day windows are calendar days also on DST change days.
- Numbers follow Home Assistant's number format and language with `language: auto`; dates and times follow the card's language when it is set, and HA's 12/24 h setting.
- The pressure sensor warning no longer shows twice (the hidden attribute was overridden by CSS).
- Keyboard focus stays on the check row after Enter and after updates.
- The energy balance's COP and η use the unrounded enthalpies, as the assessment does (6.0 vs 6.1 side by side).
- Trend axis labels have the decimals their step needs (27.5, not 28) and a flat series no longer repeats one label.
- A removed card leaves no window listener behind; the "enabled, reloads in about 30 s" note clears once the sensors appear.
- The p-h point table fits a 360 px panel in German and Swedish; the mode band legend lists defrost and cooling when they occur; the settling note no longer hides the "≈ estimated high pressure" note.
- `refrigerant` accepts `r32`, `R-32` and the like; an unknown name is an error instead of a silent R410A. The card picker links to the repository.
- The value pills are centred on the digits (they were centred on the font's line box, so the number sat low or high depending on the zoom), and the value sits a little lower: captions with a descender (Nestelinja, Lattialämmitys) and the pressure line below no longer touch the pill. Tested at seven widths for ground and air source units.
- The tooltip no longer flickers while the mouse rests on an assessment row: the card redraws the rows when Home Assistant sends new values, and the tip was hidden and shown again each time.
- Numbers follow the card's language when it is set on the card (`language: fi` gives 34,7, not 34.7 with an English profile).
- Finnish: clearer explanation of the supply and source level lines in the chart.
- log p-h: the isotherms are tabulated every 10 K with their real liquid part (CoolProp), so in the enlarged chart every isotherm can be picked and they all lean as they should (the extra ones were drawn as straight verticals). A picked line's highlight reaches the chart's edges (it stopped at the last tabulated point inside).
- log p-h: density lines and isentropes start exactly on the dew line and run to the chart's edge (they stopped at the last tabulated point inside, a few kJ/kg short at both ends); vapour quality lines likewise. Generated densely and simplified (`make_ph_extras.py`, `make_mixtures.py`).
- log p-h: every line is drawn whole and cut by the chart's edges, exactly as it is picked: no more pickable stretches without a drawn line (e.g. the level part of the 0 °C isotherm for R290/R32) or isotherms ending short of the bottom edge. Tested by clicking 1,728 lines in 32 setups (8 refrigerants, 4 widths).
- log p-h: tooltips on the line-family buttons (isotherms, isentropes, density, vapour quality) say what the lines are.
- log p-h: the isotherms are sampled densely and simplified (`tools/polyline.py`, within about a pixel of the true curve), so they bend smoothly instead of in visible corners, especially near the critical point.

## 1.17.0 – 2026-12-12

### Added
- log p-h: a saturation temperature scale (dew point, °C) on the right, so the evaporating and condensing temperatures read directly from the chart.
- log p-h: in the enlarged chart isotherms every 10 K.
- log p-h: isotherms labelled on both sides of the dome (the nearly vertical liquid part as well); isotherms (`tools/make_iso.py`, blends in `make_mixtures.py`) now tabulated up to the top of the chart, so they, the isentropes and the isochores no longer stop short below it (the chart top is again 1.12 × the highest bubble pressure, the range of these tables).
- Refrigerant saturation tables reach about 1 K below the critical temperature (CoolProp; `tools/make_sat.py`, blends with a flash started from the phase envelope): the dome is drawn smoothly up to the critical point, and pressures above 74 °C come from the table instead of an extrapolation.

### Changed
- Expected COP: the Carnot COP is now taken between the supply water and the heat source (brine in, or the air intake / outdoor air), the temperatures the usual factor is defined for, and the expected COP is 0.5 × that (measured heat pumps reach 40–60 %, about half on average: Preisinger et al., Energies 2025, 47–50 % for R290 brine/water modules; Dott et al. 2018; Aalborg University overview; OpenEnergyMonitor 45–55 %). Without those temperatures it falls back to the refrigerant's condensing and evaporating temperatures with 0.6, since that Carnot COP is lower by the heat exchangers' temperature differences. Before, 0.5 was applied to the refrigerant-based Carnot COP, which gave too low a value.
- Pressure ratio, Carnot COP, expected COP, cycle COP and ViCare COP chips: tap or click one for what it is, what it is based on and the calculation with the current values (also as a tooltip); passing checks show their calculation in the tooltip too.
- Second review round: a touch scroll over the chart no longer locks a pick (a tap does); point numbers, the 1→2s line and its "2s" label are kept clear of other labels; no liquid-side isotherm label on the left axis; process lines no longer repeat their name; × shows only for a locked pick; the enlarged phone chart keeps its sideways scroll and opens with the cycle centred; passing checks are chips in the enlarged view at any width.
- Phone view: the first heating circuit's name without a value (no supply sensor for the circuit) is no longer drawn mirrored.
- Chip calculations and the energy balance add up as shown (from the displayed values); negative temperatures in brackets; translated names in the refrigerant fallback; "outdoor air" when the source fell back to the outdoor sensor.
- Condenser approach against the dew point (the warm end of a glide); below −1 K it is flagged as a suspect supply or high pressure reading. Point 3's explanation uses the same subcooling as the assessment.
- log p-h readability (after a review at phone, tablet, desktop and wide widths, light and dark):
  - all labels are drawn last and keep clear of the dome, the cycle lines and the level lines (e.g. "−20 °C" no longer reads "20 °C"); isotherm labels are placed on the line itself; the critical point's label sits inside the dome.
  - the axes reach past the hot gas point and the critical point (point 2 and the top of the dome were cut off for R290, R134a, R407C and R454C or a cold air source cycle).
  - taller chart (up to 420 px; enlarged at least half the window height); passing checks shown as compact chips when enlarged; on a phone the enlarged chart is wider and scrolls sideways.
  - pressure ticks chosen by priority (1-2-5 first), none crowding the first enthalpy label; axis titles "p bar", "°C" and "h kJ/kg" at the ends of the axes.
  - text grows with the chart; isentropes and density lines with more contrast in dark themes; units on the first isentrope and density labels and in the read-out.
  - isotherms colour-capped so they do not compete with the cycle, and dotted inside the dome where they would look like grid lines.
  - colour-blind friendlier: the expansion line is dashed, isentropes long dashes, density lines short dashes; arrows in the middle of the cycle lines, clear of the points.
  - no phase tint above the critical pressure (supercritical).
  - with a mouse a click locks the pick (moving only previews while nothing is locked); the help button's tooltip is its title; the explanation no longer repeats the point number; the help explains the cycle colours, the °C scale and the units.

## 1.16.2 – 2026-12-12

### Changed
- log p-h, enlarged: the panel fits the window. The chart is as tall as the window allows with the controls, the point table, the energy balance and the assessment still in view (the table, the balance and the assessment side by side when the card is at least 900 px wide), follows changes of the window height, and enlarging scrolls the panel into view.
- log p-h: the axes start just left of the liquid line and below the evaporating pressure, so the cycle fills the chart (no empty band of low pressures or cold liquid). The range is kept while the cycle still fits it, so scrubbing does not make the axes jump.
- log p-h: faint phase tints (subcooled liquid bluish, superheated vapour reddish, the two-phase dome uncoloured) and isotherms coloured from cold blue through grey to hot red; the help explains both.

## 1.16.1 – 2026-12-12

### Fixed
- Logbook: a stop reason the script could not name is no longer shown as if it were the cause. ViCare's raw code names are misleading (e.g. `Inverter_Under_voltage` at an ordinary end of a hot water charge, with normal mains voltage), so the card and the script now say "reason not known, ViCare code …".
- `vicare_logbook.py`: model-specific meanings, used only on the Vitocal 333-G (modelId `CU401B_G…`), checked against the unit's own event memory: `Inverter_Under_voltage` = hot water done, `Inverter_Heatsink_fan_fault` = hot water stop at the evaporator–condenser temperature difference limit (refrigerant circuit message 07), `Liquid_Temp_1` = 3-way valve back to heating. Other models keep the generic texts, because their codes and limits can differ. The script caches the modelId (one extra API call once) and rewrites the interpretation column of the CSV when a text changes.

## 1.16.0 – 2026-12-12

### Changed
- log p-h: a picked point, process line, level or curve stays picked while the time moves (scrubbing, playback, live updates): the cross-hair, highlight and values follow it. A free spot stays where it is. × in the explanation line or Esc clears the selection.
- Very wide card (1500 px and more) with the p-h panel open: two independent columns. The point table and the energy balance sit right under the diagram on the left, the chart, its explanation and the assessment on the right; no empty band above the table.
- log p-h: the critical point's label is placed beside the point when it is near the top edge.
- Demo: `?refrigerant=` runs the same cycle with any of the eight refrigerants (pressures from its saturation table, hot gas from a 75 % efficient compression), and the tests check every refrigerant.
- README: new screenshots (ground source with a borehole, air source in hot water mode, the enlarged log p-h diagram, the phone layout).

### Fixed
- Blends with a glide (R407C, R454C): point 4 after the expansion was given the bubble point temperature, 1.5–2.5 K too cold; it is now the temperature of the two-phase state (p1, h4).
- Carnot COP and the expected COP used the mean condensing temperature but the dew point for evaporation, about 7–9 % too high for R407C and R454C; both sides now use the mean temperature (evaporation from point 4 to the dew point).

## 1.15.0 – 2026-12-12

### Added
- Refrigerants R452B (in some ground source units), R454B (a replacement for R410A) and R454C (low-GWP, newer air and ground source units). Their tables are built from the components by mass with CoolProp's mixture model (`tools/make_mixtures.py`), on the same IIR reference as the others. Demo parameter `refrigerant`.

### Fixed
- log p-h: the energy balance, point 2s, the isentropic efficiency and the cycle COP are left out in defrost and cooling (reversed cycle) and with a suspect pressure sensor, where they meant nothing (e.g. a false "efficiency 24 %, worn compressor" with a failed high pressure sensor).
- log p-h: the supply and source labels can be picked for their explanation; explanations of curves no longer repeat the curve's name; point 1 uses the same superheat as the assessment.

## 1.14.1 – 2026-12-12

### Changed
- log p-h: the axes cover the range a heat pump works in: from evaporation at −20 °C (ground source) or −35 °C (air source) and liquid at 0 °C, widened if the cycle reaches further. The empty low-pressure band and the cold liquid corner are gone, so the cycle is drawn larger. More pressure labels (3, 4, 6, 8, 15, 30 …) where there is room; the lines are clipped to the chart area.

## 1.14.0 – 2026-12-12

### Added
- log p-h: vapour quality lines (x 0.2–0.8) inside the dome and the critical point.
- log p-h: isentropes (constant entropy) and isochores (constant density) in the vapour region, point 2s at the end of ideal (isentropic) compression with a dashed line 1 → 2s. Entropy and density tables for all five refrigerants come from CoolProp (`tools/make_ph_extras.py`).
- Energy balance under the point table: condenser h2 − h3, evaporator h1 − h4, compressor h2 − h1, ideal compression h2s − h1, isentropic efficiency, suction gas density and the cycle COP (h2 − h3) / (h2 − h1).
- Assessment: the compressor's isentropic efficiency (below 50 % a warning, below 40 % or above 100 % bad, with the likely reasons) and the cycle COP next to ViCare's COP.
- Explanations: hover over or tap the chart and the line under it explains the nearest point, process line, curve or region, with the pressure, enthalpy, temperature, vapour quality (or entropy and density) at that spot. A cross-hair and a highlight show what is explained.
- Buttons for the line families (isotherms, isentropes, density, vapour quality; the choice is kept in the browser; on a narrow card only the isotherms by default), a help list "How to read the chart" (ⓘ) and an enlarge button for a full-width, taller chart.

## 1.13.1 – 2026-12-12

### Fixed
- Phone view: the name of the (first) heating circuit, e.g. *Floor heating*, no longer sits on the supply pipe that comes down at its left; it moves a little to the right.
- Phone view: the compressor speed moves up under the compressor, clear of the *Subcooling* caption.
- A long heating circuit name (e.g. German *Fußbodenheizung*) moves clear of the supply pipe beside the loop, and is squeezed a little if there is still no room.
- Tests: every diagram text is checked against the other texts and the pipes in several layouts and languages.

## 1.13.0 – 2026-12-12

### Fixed
- Visual editor: options left out of the configuration showed as off or empty (e.g. *Show trends* off although the trend was shown). The editor now shows the defaults the card uses and writes only the options you change. When Home Assistant's form is not available, its own editor is used, where at least the switches and numbers show their defaults.
- Subcooling no longer warns when the return water sets it: when the liquid line is within 3 K of the return water, the limit grows to tc minus the return water. A large difference between them gives a large subcooling on a correctly charged unit.
- log p-h: the supply and source levels are labelled where they clear the cycle points and lines (inside the cycle first), the isotherm labels keep clear of the points, and every chart text has a halo so lines do not cover it. The ground source level reads *Brine out* (or *Brine in*) instead of *Source*.
- Phone view: *Heating* and *Hot water* sit below the 3-way valve, left of the cylinder, instead of on top of the valve, and the *Supply* caption is shown.

### Changed
- With the log p-h panel open, the panel keeps its tallest height while you scrub or play back, so the trend buttons below it stay in place.
- The diagram and the p-h panel are side by side only on very wide cards (1500 px); below that the panel opens under the diagram, which keeps its scale and readable text.
- Logbook markers: starts (with preparation and valve) in an upper lane, stops and defrosts in a lower one, unusual entries in the middle on top. Markers closer than their width are merged; the tooltip lists all of them.
- Ground source: the brine temperatures have their own trend panel and scale, so the brine ΔT is visible.

### Documentation
- README: how to use the card with other heat pumps than Viessmann (roles to set, the minimum sensors, a YAML example and what works only with ViCare), in all four languages.

## 1.12.0 – 2026-12-12

### Changed
- Phone layout: the house side below the refrigerant circuit is drawn mirrored, so the 3-way valve sits at the left edge. The supply comes straight down into the valve and the return leaves the tee straight to the left; the long pipes round the house side are gone. Texts stay readable. The wider layouts are unchanged.

## 1.11.1 – 2026-12-12

### Changed
- Borehole: the two brine pipes and the legs of the U-tube are drawn closer together, and the borehole is narrower.

## 1.11.0 – 2026-12-11

### Added
- Option `collector` for ground source units (editor: *Ground collector*): `borehole` draws a borehole with a U-tube below the ground line, both brine pipes running under the ground into it; `horizontal` draws a horizontal loop meandering in the ground, and the brine labels read *from / to ground* (Finnish *Maasta / Maahan*). `auto` keeps the neutral brine loop, as ViCare does not report the collector type. The phone layout is widened a little to fit the collector.
- Demo parameter `collector`.

## 1.10.0 – 2026-12-11

### Changed
- Phone layout (below about 520 px): the diagram has two layers. The refrigerant circuit stays on top, and the house side (3-way valve, hot water cylinder, buffer, one or two heating circuits) is drawn below it, as in the full layout, joined by the supply and return pipes. Before, the phone layout showed the refrigerant circuit only. The text stays as large as before; the card gets taller.
- The buffer temperature no longer outgrows the buffer symbol at large text sizes.

## 1.9.0 – 2026-12-11

### Added
- Option `min_layout` (`narrow`, `mid`, `full`; editor: *Smallest layout*): the smallest diagram layout the card falls back to. With `mid` a dashboard seen on a phone in landscape shows the hot water cylinder and the heating circuit instead of the refrigerant circuit alone; a wider card still gets the full layout.
- Demo parameter `minlayout`.

## 1.8.0 – 2026-11-23

### Added
- Sensors from other sources than ViCare (Optolink, open3e, ESPHome, Modbus): the on/off roles (`compressor`, `circ_pump`, `circ_pump_2`, `dhw_circ`, `dhw_charging`) accept `1`/`0`, `true`/`false`, `open`/`closed` and numbers (non-zero is on), in the diagram, the history and the timeline. `dhw_charging` may also be the diverter valve's position (`Warmwasser`, `WW`, `DHW`, `domesticHotWater`, `hot water`; anything else is heating), so hot water runs are recognised.
- Pressures in kPa, hPa, mbar, MPa, Pa or psi are converted to bar from the sensor's unit, trends included.
- A pressure above the refrigerant's critical pressure is reported as a wrong unit or scale (e.g. Optolink's 0.1 bar steps) instead of a faulty sensor, and it is not used for tc, t0, superheat or subcooling.
- Demo parameters `fault=scale`, `dhw=1` and `onoff=num|text`.
- Demo: a snapshot of a Vitocal 300-G (CU401B) from PyViCare's test data, with buffer cylinder and brine pump speed. The demo snapshots now include the brine pump speed (`primary_circuit_pump_rotation`) where the unit reports it.
- README: link to the live demo on GitHub Pages.

## 1.7.0 – 2026-11-22

### Added
- Pressure sensor check. A drifting pressure transmitter gives believable but wrong readings and usually no fault code, while tc, t0, superheat, subcooling and the health check all go wrong. The card shows a message under the diagram (and in the log p-h assessment) when a reading is physically impossible:
  - high pressure: the condensing temperature is below the heating supply water or the liquid line, or above the hot gas;
  - low pressure: the evaporating temperature is above the incoming brine (outdoor air for air source) or the suction gas.
  Only a settled run is checked: the compressor must have run at least the settling time (`steady_minutes`, 10 min) and the condition must hold now and 5 minutes earlier; not at standstill, during defrost or cooling, or right after a defrost. tc or t0 is shown in the warning colour, and the checks that depend on the suspect sensor are left out. The margins were checked against a week of a healthy Vitocal 333-G without a single message.
- Demo parameters `fault=hp|lp` and `cycle=<minutes>`; the synthetic unit's entities have realistic `last_changed` times.

### Changed
- Example dashboard: the weekly charts follow one date picker (week, month, year, ‹ › to step back) instead of a fixed 365 days; the weekly table is full width below the charts and scrolls for older weeks.
- Example dashboard: the brine chart uses colour pairs (blue from the ground, red to the ground; dark mean, light minimum).
- `heatpump_weekly.yaml` keeps 80 weeks instead of 104, so the list stays under Home Assistant's 16 kB attribute limit for the recorder.

## 1.6.0 – 2026-11-22

### Changed
- The diagram is better balanced and drawn larger: the right side is narrower (shorter ground loop with the brine pump and labels closer to the evaporator, "Brine circuit" under the loop, outdoor air above it; a narrower outdoor unit for air source), and the left margin is smaller. At the same card width the full view is about 9–10 % larger for ground source and 3 % for air source (mid view: 11 % and 3 %, phone view: 3 %).
- Two heating circuits are drawn taller (71 instead of 54 units each) and the full view is 16 units taller for them; the second circuit's mixing valve caption sits left of the valve motor.
- The full view is used from 0.6 px per drawing unit (was 0.58), so labels stay clear of each other at its narrowest. Fixed text overlaps at that width (buffer temperature and pump speed, brine return and evaporator captions) and the air source superheat caption touching the outdoor unit at about 860 px.

## 1.5.0 – 2026-11-22

### Added
- Input power of the unit from your own meter (role `power`, W or kW). Shown in the header next to the outdoor temperature and follows the history cursor; hidden when no entity is set. The sign is ignored, as sub-meters often report consumption as negative.

## 1.4.0 – 2026-11-22

### Added
- Second heating circuit. The options `heating_circuit_2` (`auto`, `none`, `floor`, `radiators`) and `mixer_2` draw it below the first circuit; `auto` draws it (as radiators) when the device has a second supply temperature sensor or circulation pump. Both circuits take their water from the same buffer outlet or supply pipe through a branch, and their returns join on a return manifold. A mixed circuit has its own mixing valve and pump, and with a buffer every circuit has its own pump.
- Each circuit is coloured by its own supply temperature (its own gradient and value), and its flow animation runs with its own pump.
- New roles `circ_supply_2` and `circ_pump_2` (found automatically: the second ViCare entity of the same kind, `…_2`), and `circ_pump_speed_2` and `mixer_2` for your own sensors.
- Circuit names `circuit_name` and `circuit_name_2`. With two circuits the default names are "Heating circuit 1" and "Heating circuit 2".
- Demo parameters `circuits=2`, `circuit2`, `mixer2`, `name1`, `name2`, and browser tests for two circuits.

### Unchanged
- The one-circuit layout is drawn exactly as before.

## 1.3.0 – 2026-11-22

### Changed
- Air source layout: the 4-way valve caption no longer crosses the outdoor unit, and the phone layout no longer has overlapping labels. Bottom labels are no longer clipped in the mid-width layout.
- README screenshots show the current card (ground and air source).

### Removed
- The `heatpump_dhw.yaml` example package (lift tc − t0 per hot water run) and its dashboard cards, as the lift was removed from the card in 1.2.0.

### Added
- Swedish and German. The new `language` option (`auto`, `en`, `fi`, `sv`, `de`) fixes the card's language; `auto` follows Home Assistant. The logbook script takes `--lang sv` or `--lang de`.
- Automated browser tests (`npm test`) that open the demo with every unit snapshot and operating phase, and a GitHub Actions workflow that runs them.

## 1.2.0 – 2026-11-22

### Removed
- The lift tc − t0 from the diagram and the health check, and the `max_lift` option. An old `max_lift` in a configuration is ignored.

## 1.1.0 – 2026-11-22

### Added
- Disabled sensors: for an administrator the card lists the disabled ViCare sensors it would use, with an *Enable* button and a link to the device page. Sensors the device does not have are listed separately.
- Message log for units without a logbook (Vitocal 250-A, 252-A, 200-A, 151-A, newer 222-S): `vicare_logbook.py` logs status, info, service and fault messages as they appear. Texts for about 1 850 message codes in `examples/vicare_codes.json` (from open3e, Apache-2.0).
- Defrost marker on the timeline; the legend shows only the kinds that occur.

## 1.0.0 – 2026-11-22

### Added
- Units without a high pressure sensor: the condensing temperature is estimated from the liquid line and the supply water and marked with ≈; the checks that depend on it are left out.
- Demo snapshots of real units from PyViCare's test data: Vitocal 250-A, 252-A, 222-S, 200-A (two ViCare devices) and 333-G.

### Fixed
- Split units whose system controller has no refrigerant sensors are combined with the outdoor unit. Gas boilers and ventilation units of the same account are left out.
- Superheat limits for air source units that measure the suction after an internal heat exchanger.
- Return pipe colour when there is no return sensor.

## 0.17.0 – 2026-11-22

### Added
- Air source health check: outdoor air against evaporation; hot gas limits for air source units and R32. No assessment during defrost and cooling, and none until operation has settled after a defrost.
- log p-h: source and supply temperature levels.
- Split units: missing sensors are taken from the other heat pump devices of the same ViCare account, or from `extra_devices`.

## 0.16.0 – 2026-11-22

### Added
- Compressor speed (% or rps), expansion valve opening and circulation pump speed. Flow animations and pumps run faster or slower with them.

## 0.15.0 – 2026-11-22

### Added
- Air source heat pumps (`source: air`): outdoor unit with the finned coil and the fan, a Viessmann-style 4-way valve, defrost (preparation, reverse cycle, passive) and cooling.

## 0.14.0 – 0.14.2 – 2026-11-22

### Added
- Buffer cylinder, mixing valve, radiators, diverter valve and flow-through heater symbols.
- Every sensor can be replaced with your own entity in the visual editor.
- Separate switches for the logbook text and the timeline markers.

### Fixed
- An unavailable heating circuit supply value is hidden; the mixing valve stays clear of the supply riser.

## 0.13.1 – 2026-11-21

- First version in this repository.
