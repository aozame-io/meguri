import { diagramFromText } from 'meguri/preact';

/** A diagram of PlantUML with its lanes. */
export const plant = diagramFromText(`@startuml
|Customer|
start
:Order a plant;
|#lightblue|Greenhouse|
:Look for it;
if (Is it there?) then (yes)
  :Pack it
  with care;
else (no)
  #pink:Grow one|
endif
|Customer|
:Water it;
stop
@enduml`);
