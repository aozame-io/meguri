# @meguri-dev/aws-icons

The [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) for the editor meguri, with the groups that go around
them and common architectures.

```tsx
import { aws } from '@meguri-dev/aws-icons';

<DiagramEditor label="Plan" iconSets={[aws]} />;
```

The icons are loaded when the reader first opens “AWS” or looks for a shape: about 800 KB, compressed.

The code is under the [MIT license](LICENSE). The pictures in `icons/` are not: they belong to AWS, which gives them out under
CC BY-ND 2.0. They must stay as they are. See [icons/README.md](icons/README.md).

To take over newer icons, clone <https://github.com/awslabs/aws-icons-for-plantuml>, run
`bun packages/aws-icons/update.ts <folder of the clone>`, and write the new release, commit and checksum into
`icons/README.md` and `tests/icons.test.ts`.
