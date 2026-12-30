/** A C4 diagram of Mermaid, which keeps its text. */
import { readDiagram } from 'meguri/preact';

export const contexts = await readDiagram(`C4Container
  title Library
  Person(reader, "Reader", "Looks for books, and borrows them")
  System_Boundary(library, "Library") {
    Container(web, "Website", "TypeScript, React", "Shows what is there, and when it comes back")
    Container(api, "Lending", "Bun", "Knows who has which book")
    ContainerDb(books, "Books", "PostgreSQL", "All books and readers")
    ContainerQueue(letters, "Letters", "NATS")
  }
  System_Ext(post, "Post", "Sends letters")
  Rel(reader, web, "Looks for books", "HTTPS")
  Rel(web, api, "Asks", "JSON")
  Rel(api, books, "Reads and writes", "SQL")
  Rel(api, letters, "Puts letters")
  Rel(letters, post, "Hands over")
  Rel_Back(reader, post, "Reminds")
  UpdateElementStyle(api, $bgColor="#0f766e", $borderColor="#0f766e")`);
