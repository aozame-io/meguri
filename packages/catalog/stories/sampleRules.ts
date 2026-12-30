/** Mermaid diagrams of rules, events, calls and data. Most of what they show can only be changed in the text. */
import { readDiagram } from '@meguri-dev/core';

import { side } from './sampleMoreMermaid';

const TEXTS = [
  `eventmodeling
tf 01 ui PlantList
tf 02 cmd WaterPlant { plant: string }
tf 03 evt Care.PlantWatered { litres: number }
tf 04 rmo DryPlants
tf 05 processor Reminder
tf 06 cmd TellGardener
tf 07 evt Mail.GardenerTold`,
  `railroad-ebnf
title "The name of a plant"
name = genus, " ", species, [ " var. ", variety ] ;
genus = capital, { letter } ;
species = letter, { letter | "-" } ;`,
  `zenuml
title Water a plant
@Actor Gardener
@Database Log
Gardener->App.water(plant) {
  dry = Sensor.measure()
  if (dry) {
    Pump.start()
    Log.write(plant)
  } else {
    App->Gardener: Not today
  }
}`,
  `yaml
style sensors[0] fill:#fef3c7,stroke:#d97706
---
greenhouse: North
open: true
sensors:
  - name: soil
    every: 10m
  - name: light
    every: 1h
pump:
  litres: 2.5
  hours: [7, 19]`,
];

const read = await Promise.all(TEXTS.map((text) => readDiagram(text)));
export const rules = side(read, [1100, 640], 2);
