# Shapes, icons and pictures

What can be put on a page: the list of shapes, templates to begin with, icons of clouds and networks, pictures, and shapes of your own.

## The list of shapes

Press a shape in the list, and it lands in the middle of what you see. Drag it to put it somewhere else. What you type right after that is its text.

The shapes are sorted into kinds, such as general ones, screens, the signs of flowcharts and those of UML. Kinds that few people need, such as BPMN and floor plans, are under “More kinds” at the end. “On this page” at the top has the shapes that the page uses already.

### Finding a shape by its name

“Find a shape” looks through all kinds. It also knows what a shape stands for, such as “decision” or “database”, and its English name in any language.

You can add what was found without the mouse. Enter adds the first shape, and Alt+Enter joins it to the chosen one.

### Going on from a shape

- **The same shape again**: press the arrow beside a shape. After a diamond comes a rectangle for the next step.
- **Another shape**: choose a shape, hold Alt, and press the other one in the list.
- **Between two shapes**: drag a shape from the list onto the line that joins them. What comes after makes room if there is too little.

### Changing the shape

A shape on the page can become another one. Choose it and press “Change the shape” in the format panel or in the menu of a right click. It keeps its text, its lines, its size and its look. Several can be changed at once.

### Screens and frames

To draw the pages of an app, take a frame from “Screens”: there are phones, tablets and computers. A new screen stands beside the others. Press the name above it to choose the screen, and double-click the name to change it.

“Size of the frame” in the format panel has sizes by name, such as A4, a business card, a phone or a square post. “Swap width and height” lays the frame on its side. To begin with a sheet of paper, take “Paper” from “Screens”.

### Sections around screens

A “Section” is a box with a title around screens that belong together. Choose the screens and take “Put a section around it” from “Order and groups” or from the menu of a right click. The screens move along with it. The sign at its corner folds it to its title.

A line that leads to a section goes back to the screen that was seen last in it when you “Try the screens”. That is how tabs work in many apps.

### Class, entity relationship and sequence diagrams

- **Classes**: a class is a box with rows for its title, its fields and its methods. Double-click a row to write in it, and copy a row for the next field.
- **Entity relationship diagrams**: place a [table](database.md#tables-of-a-database) for each entity. You can also use the shapes under “Entities and relations”, with the attributes around their entity.
- **Sequence diagrams**: place lifelines side by side and draw the messages between their dashed stems. A message stays at the height where you let its end go.

## Templates

You can begin with a finished drawing instead of an empty page. Open “Insert a template” in the File menu, or look for one such as “organization” or “mind map” with “Find a shape”. An empty page also has a button for it in the middle.

There are screens of an app, flows, the parts of software, mind maps, boards of tasks, timelines and more. They are made of ordinary shapes and lines, so change them as you like. When the page has a drawing already, the template goes below it.

## A process in BPMN

“BPMN”, under “More kinds” in the list, has events, tasks, gateways, data and conversations. Choose one on the page, and “BPMN” in the format panel changes what it says. Pools and lanes are under “Containers”.

- **Event**: where it stands (start, intermediate, on the edge of a task, end) and its sign, such as a message or a timer. An event that sends something has a filled sign, and one that does not interrupt its task has a dashed edge.
- **Task**: who or what does it, its edge (call, transaction, event subprocess), and the marks at its foot, such as “Repeats” or “Has steps inside”.
- **Gateway**: exclusive, parallel, inclusive, by event, or complex.
- **Data**: input or output, and whether there are several.

The editor does not check whether a process follows the rules of BPMN, and it neither reads nor writes `.bpmn` files.

## The devices of a network

“Network” in the list has computers, servers, routers, switches, firewalls and more. The name of a device stands below its picture. Its colors are under “Look” in the format panel, as for any other shape.

## Clouds and clusters

The list has pictures for the architecture of a system:

- **Cloud**: virtual machines, functions, containers, storage, queues, gateways and more. They belong to no provider.
- **Kubernetes**: pods, services, volumes and the rest of a cluster.
- **AWS**: [the logos of AWS](#the-logos-of-aws), in the app.

“Find a shape” knows the names of many services too: “s3” finds “Object storage”.

The official icons of Azure, Google Cloud and Kubernetes are not in meguri. If you may use them, open their files as [shapes of your own](#shapes-of-your-own).

There is more in the list: “Floor plan” has walls, doors and furniture, “Circuit” has resistors and logic gates, and “Value stream” has the signs for steps and stock.

### The logos of AWS

The app has the [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) under “AWS” in the list. “Find a shape” finds them by a short name, such as “s3”, and by what they are for, such as “load balancer”.

- **Services**: a press puts the logo on the page, with its name. Alt and a press joins it to the chosen shape.
- **Groups**: frames for a Region, a VPC, a subnet and more. Choose the servers and press “Private subnet” to put the frame around them. With nothing chosen, the frame is empty.
- **Common architectures**: a web application, containers, an API without servers, a static website, work through a queue, and a data lake. They are normal shapes and lines to change as you like.

AWS gives these pictures out under the license [CC BY-ND 2.0](https://github.com/awslabs/aws-icons-for-plantuml#license-summary). meguri has them unchanged, and its own license does not cover them. AWS lets its customers and partners make architecture diagrams with them. meguri is not made or endorsed by AWS.

## Pictures

Paste a picture, or let its file go over the drawing. “Picture or video from a file” in the list of shapes does the same. PNG, JPEG, GIF, WebP, AVIF and SVG can be shown.

To write below a picture, choose it and type. A large picture is made smaller on the page, but goes into the file in its full size.

### The look of a picture

Choose a picture, and “Picture” in the format panel has these:

- **How it lies in its frame**: all of it, filling the frame, or stretched.
- **Light and color**: the brightness, the contrast, the saturation and the warmth. “Back to its own colors” takes the change back.
- **Crop**: press the button, or double-click the picture. The handles set the frame, and a drag moves the picture behind it. Enter ends it.

For a circle, as for the face of somebody, make the frame a square and choose “Fill the frame”. Then choose “Rounded corners”, with a “Corner radius” of half the width or more.

::: warning The file keeps the whole picture, also when it is cropped
When a part of it is not for others to see, cut the picture itself before you put it in.
:::

### Videos

A video (MP4 or WebM, up to 20 MB) comes in the same way as a picture. While you edit, you see one picture of it. It plays in “Try the screens” and when you [present the pages](slides.md#presenting-the-pages).

At first it starts by itself, without a sound, and begins again at its end. “Video” in the format panel has “Starts when it is pressed”, “Stops at its end” and “With sound”.

### Turning an SVG into shapes

An SVG can become shapes that you change one by one. Choose it and press “Turn into shapes”, or paste the text of an SVG file. Its forms, colors, gradients and texts come along.

### A picture of HTML

HTML comes in as a picture of how it looks. Paste its text, or let an `.html` file go over the drawing. With “Picture of HTML” in the list of shapes, you can also say how wide it is.

The file keeps the HTML, so “Edit the HTML” in the format panel can change it and draw it again. Scripts do not run, and no pictures or fonts are loaded from other sites. What it needs has to be in the HTML itself.

## Shapes of your own

“My shapes”, below the list of shapes, keeps what you use often. Choose something on the page and press the button with the plus sign. With several shapes chosen, the lines between them are kept too. The app has them for all of its drawings.

The menu beside it saves them as a file to hand on, and opens such a file. It is the `.xml` file in which diagrams.net keeps shapes as well.

## Links and data

At the end of the format panel, a shape or a line can be given a link, a tooltip and data.

- **Link**: it goes to an address, or to another page of the drawing. While you edit, the button beside the link opens it. Where the drawing is only looked at, a click on the shape does.
- **Tooltip**: a text that comes up while the pointer rests on the shape.
- **Data**: values with a name, such as `owner` and `Mika`. They come up in place of a tooltip where there is none.

### Links that do something in the drawing

A link can also change what is seen:

- **Show or hide what has a tag**, once the page has [tags](arrange.md#tags). A press on a server can bring up its parts, for example.
- **Do something here…** makes steps, one after the other: show, hide, set the opacity, change the look, make stand out for a moment, go to a place, wait, or turn the page. Each step is for everything, for a tag, or for one thing by its name.

Where the drawing is only looked at, this changes only what the one who looks sees. While you edit, it changes the drawing itself.

### Data in the text

With “Fill in %name% in the text”, the data stands in the text: `Shop: %owner%` is drawn as `Shop: Mika`. A name that the shape does not have is looked up in the containers around it. `%page%` is the name of the page, and `%id%` the id of the shape. Write `%%owner%` to have `%owner%` in the text.

## Fine points

### Shapes

- With a container chosen, a shape that you press goes into it. Where a shape stands already, the new one comes beside it.
- A diamond grows only when its text would stand over its sides. A new box gets a little wider when only a letter or two would be left in its last line.
- There is no arrow beside a shape where a line comes in. Out of a lane, the arrow adds the shape to the next lane.
- Containers, tables, texts and pictures cannot get another shape.
- When a frame gets another size, what lies in it stays where it is, unless it [goes by a side](arrange.md#when-a-container-gets-another-size). On paper, 100 pixels are one inch, as on [the paper of a page](export.md#paper-and-background).
- Before any screen of a section was seen, a line to it goes to its “One to begin with”, or else to the first one.

### Pictures and videos

- Exports and prints have one picture of a video. Where the browser does not let one with sound begin by itself, it waits for a press.
- A moving GIF moves in “Try the screens”.
- Clip paths, masks, patterns and filters of an SVG do not become shapes. A picture that is cropped or has a text below it cannot be turned into shapes.
- HTML is drawn in three times its size. A page longer than 5,000 pixels is cut off there.
- “Fill” under “Look” is behind the picture, and “Line” is its border.

### Links

- Only `http`, `https` and `mailto` links are opened. Any other link stays in the file and does nothing.
- For “Change the look”, give the key that a `.drawio` file has for it, such as `fillColor`.
- The name of a value begins with a letter and has no spaces.
- An SVG has the links and the tooltips too. Data goes there only as a part of a text or a tooltip.

### To and from draw.io

- A file with icons of draw.io (networks, AWS, Azure, Google Cloud, Kubernetes) shows our picture for the same kind of thing. The names stay in the file: opened in draw.io again, it has its icons. Icons that have no such picture are rectangles.
- Icons of AWS show the logos of AWS. One that has another color or is turned over keeps our own picture, since the license allows no changed logos.
- In draw.io, the shapes of “BPMN”, “Kubernetes”, “Floor plan”, “Circuit” and “Value stream” show the same kind of thing. Those of “Cloud” are plain boxes with their text.
- “Fill the frame” for a picture is our own. draw.io shows all of the picture.
- Of the actions that a link can have, all but `flow` and `explore` work. What is not known stays in the file.
