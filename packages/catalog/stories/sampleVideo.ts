/** A phone with a video of a ball that rolls by, drawn for this. A sign and a button stand before it. */
import { readDrawio, type Diagram } from 'meguri/preact';

/** Two seconds, without a sound. */
export const BALL =
  'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAOVEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggN/7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECfQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYhhgidjVbOTYZyBACK1nIN1bmSIgQCGhVZfVlA5g4EBI+ODhAdzWUDgibCBoLqBWpqBAhJUw2dAgHNzoGPAgGfImkWjh0VOQ09ERVJEh41MYXZmNjAuMTYuMTAwc3PaY8CLY8WIYYInY1Wzk2FnyKVFo4dFTkNPREVSRIeYTGF2YzYwLjMxLjEwMiBsaWJ2cHgtdnA5Z8ihRaOIRFVSQVRJT05Eh5MwMDowMDowMi4wMDAwMDAwMDAAH0O2dUHV54EAo9KBAACAgkmDQgAJ8AWWADgkHBj2AAAwYAAAeLn/Jnf//+2c///vI5+UQukv//dwj///4An//2AcDh5ktIa//3g3//7AP/+0olPr1BXEK0nOBzwAo6mBAH0AhgBAkhwQWQAAAyAAAHpMsmBPwZyqrKFkTx5MTU9RN8a6q8p4AKOdgQD6AIYAQJKcEFgAAAMgAAB7PjkkTXK5feXMoOyjl4EBdwCGAECSHBBZAAADIAAAYHb/Xqxgo5WBAfQAhgBAkpwQVqAAAyAAAFn5huCjmIECcQCGAECSHBBZAAADIAAAejmmZEmmQKOVgQLuAIYAQJKcEFgAAAMgAABZ+Ybgo5WBA2sAhgBAkhwQWQAAAyAAAFn5huCjlYED6ACGAECSnBBUYAADIAAAWfmG4KOXgQRlAIYAQJIcEFkAAAMgAABbnU82XwCjlYEE4gCGAMCSnBBUYAADIAAAWfmG4KOVgQVfAIYAQJIcEFkAAAMgAABZ+Ybgo5WBBdwAhgBAkpwQVqAAAyAAAFn5huCjl4EGWQCGAECSHBBZAAADIAAAW51PNl8Ao5WBBtYAhgBAkpwQWAAAAyAAAFn5huCjlYEHUwCGAECSHBBZAAADIAAAWfmG4BxTu2uRu4+zgQC3iveBAfGCAaTwgQM=';
const PICTURE =
  '/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgYGBwYHCEhISEhISckJygoKCcnJycoKCgrKyszMzMrKysoKCsrMDAzMzc5NzQ0MzQ5OTw8PEhIRUVUVFdnZ3z/xAB5AAEBAQEBAAAAAAAAAAAAAAAABwUBBgEBAAIDAQEAAAAAAAAAAAAAAAEGBQQDBwIQAQACAgMBAAAAAAAAAAAAAAABAgSyNIIzgREBAAECAwUDDQEAAAAAAAAAAAECERJyA1EyMwQToWHhsbLBohVxY2IhFDEF4kH/wAARCABaAKADASIAAhEAAxEA/9oADAMBAAIRAxEAPwDywC9qwAAAAACAAAAAAAAAAAAAASAAAAACAAAAAAAAAAAAAASNzD96/dZYbcw/ev3WWjr8HUy1ebLvRv0ZoWAB4sv7AzePfrtCRK7m8e/XaEielfr+FVnnyQqfNb8ZfTIAtrCAAAAAAAAAAAAkbmH71+6yw3XCunHRVT+MUTF/fEw+4m0xOybr2IIKX7N+J6v9LB938nb4K5m8e/XaEidcWXl9DoUTTixXm97W/wAjvnYxGrqdSq9rfS20AZZpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/2Q==';
const WRAP = 'whiteSpace=wrap;html=1;';
const cells = [
  `<mxCell id="phone" value="" style="container=1;collapsible=0;meguriClip=1;meguriTitle=Match;rounded=1;absoluteArcSize=1;arcSize=32;strokeColor=#c4c9d1;${WRAP}" vertex="1" parent="1"><mxGeometry x="40" y="40" width="240" height="320" as="geometry"/></mxCell>`,
  `<mxCell id="video" value="" style="shape=image;html=1;image=data:image/jpeg,${PICTURE};meguriVideo=data:video/webm,${BALL};meguriVideoWay=waits;meguriTitle=The ball;" vertex="1" parent="phone"><mxGeometry x="0" y="0" width="240" height="135" as="geometry"/></mxCell>`,
  `<mxCell id="live" value="LIVE" style="rounded=1;fillColor=#c62f2f;strokeColor=none;fontColor=#ffffff;fontStyle=1;fontSize=11;${WRAP}" vertex="1" parent="phone"><mxGeometry x="184" y="12" width="44" height="20" as="geometry"/></mxCell>`,
  `<mxCell id="title" value="Rolling ball, first round" style="text;html=1;align=left;fontSize=16;fontStyle=1;" vertex="1" parent="phone"><mxGeometry x="16" y="152" width="208" height="28" as="geometry"/></mxCell>`,
];
export const filmed: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Match"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
