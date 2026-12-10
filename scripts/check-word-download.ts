import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { newProfile, newExperience } from '../src/model/defaults';
import { buildDocx } from '../src/render/docx';
import { safeFileName, saveFile } from '../src/platform';
import type { TemplateId } from '../src/model/types';

const wordMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const templates: TemplateId[] = ['classic', 'modern', 'minimal', 'sidebar', 'twocol'];
let wordBlob: Blob | undefined;
for (const cvLang of ['he', 'en'] as const) {
  for (const template of templates) {
    const profile = newProfile();
    profile.cvLang = cvLang;
    profile.personal.name = cvLang === 'he' ? 'ליאור אליס' : 'Lior Elis';
    profile.summary =
      cvLang === 'he' ? 'ניהלתי מעל 150 חשבונות בנק.' : 'Managed more than 150 bank accounts.';
    profile.design.template = template;
    const role = newExperience('work');
    role.title = cvLang === 'he' ? 'מנהלת צוות' : 'Team Lead';
    role.org = 'QA Example';
    role.start = '2023';
    role.current = true;
    role.bullets = [{ id: 'qa-bullet', text: profile.summary, source: 'user' }];
    profile.experience.push(role);
    const before = JSON.stringify(profile);
    const blob = await buildDocx(profile);
    assert.equal(blob.type, wordMime);
    const archive = await JSZip.loadAsync(await blob.arrayBuffer(), { checkCRC32: true });
    for (const part of [
      '[Content_Types].xml',
      '_rels/.rels',
      'word/document.xml',
      'word/styles.xml',
      'word/numbering.xml',
    ]) {
      assert(archive.file(part), `Missing Word package part: ${part}`);
    }
    const xml = await archive.file('word/document.xml')!.async('string');
    assert(xml.includes(profile.personal.name), 'The name must remain in the Word document');
    assert(xml.includes(profile.summary), 'Word must retain the number and its qualifier');
    if (cvLang === 'he')
      assert(xml.includes('<w:bidi/>'), 'Hebrew Word needs RTL paragraph settings');
    assert.equal(JSON.stringify(profile), before, 'Export must not change the draft');
    if (cvLang === 'he' && template === 'modern') wordBlob = blob;
  }
}
assert(wordBlob);
assert.equal(safeFileName('  ליאור אליס  '), 'ליאור אליס');
assert.equal(safeFileName('ליאור / אליס:*?'), 'ליאור אליס');
assert.equal(safeFileName(''), 'CV');

// Model the browser interfaces used by saveFile, without starting or controlling a browser.
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
const originalTimer = globalThis.setTimeout;
const documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
const claudeDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'claude');
const anchors: {
  href: string;
  download: string;
  attached: boolean;
  clicked: boolean;
  remove(): void;
  click(): void;
}[] = [];
const created: { url: string; blob: Blob }[] = [];
const revoked: string[] = [];
const timers: (() => void)[] = [];
let failCreate = false;
let failClick = false;
let failAppend = false;
try {
  Object.defineProperty(globalThis, 'claude', { configurable: true, value: undefined });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement(tag: string) {
        assert.equal(tag, 'a');
        if (failCreate) throw new Error('Link creation failed');
        const anchor = {
          href: '',
          download: '',
          attached: false,
          clicked: false,
          remove() {
            this.attached = false;
          },
          click() {
            if (failClick) throw new Error('Download activation failed');
            this.clicked = true;
          },
        };
        anchors.push(anchor);
        return anchor;
      },
      body: {
        appendChild(anchor: (typeof anchors)[number]) {
          if (failAppend) throw new Error('Attachment failed');
          anchor.attached = true;
        },
      },
    },
  });
  URL.createObjectURL = (blob) => {
    const url = `blob:word-download-qa-${created.length}`;
    created.push({ url, blob: blob as Blob });
    return url;
  };
  URL.revokeObjectURL = (url) => {
    revoked.push(url);
  };
  globalThis.setTimeout = ((callback: () => void) => {
    timers.push(callback);
    return 1;
  }) as unknown as typeof setTimeout;

  const filename = 'ליאור אליס קורות חיים.docx';
  assert.equal(await saveFile(filename, wordBlob), 'saved');
  assert.equal(
    anchors.at(-1)!.download,
    filename,
    'Hebrew filename and extension must be passed intact',
  );
  assert.equal(anchors.at(-1)!.clicked, true);
  assert.equal(anchors.at(-1)!.attached, false);
  assert.equal(created.at(-1)!.blob, wordBlob, 'Pass the original Word Blob without re-encoding');
  assert.equal(revoked.length, 0, 'Do not revoke before download activation can consume the URL');
  timers.splice(0).forEach((callback) => callback());
  assert.deepEqual(
    revoked,
    created.map((item) => item.url),
  );

  for (const failure of ['create', 'click', 'append'] as const) {
    failCreate = failure === 'create';
    failClick = failure === 'click';
    failAppend = failure === 'append';
    assert.equal(await saveFile(filename, wordBlob), 'failed');
    assert.equal(
      anchors.at(-1)!.attached,
      false,
      'Failed downloads must not leave an anchor in the document',
    );
    timers.splice(0).forEach((callback) => callback());
    assert.deepEqual(
      revoked,
      created.map((item) => item.url),
      'Failed downloads must also release their Blob URL',
    );
  }
  failCreate = false;
  failClick = false;
  failAppend = false;

  // The artifact download adapter is a separate path and should not create browser URLs.
  const browserUrlCount = created.length;
  let savedName = '';
  Object.defineProperty(globalThis, 'claude', {
    configurable: true,
    value: {
      use: async () => ({
        save: async ({ filename, data }: { filename: string; data: Blob }) => {
          savedName = filename;
          assert.equal(data, wordBlob);
        },
      }),
    },
  });
  assert.equal(await saveFile(filename, wordBlob), 'saved');
  assert.equal(savedName, filename);
  Object.defineProperty(globalThis, 'claude', {
    configurable: true,
    value: {
      use: async () => ({
        save: async () => {
          throw { code: 'declined' };
        },
      }),
    },
  });
  assert.equal(await saveFile(filename, wordBlob), 'declined');
  assert.equal(created.length, browserUrlCount);
} finally {
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
  globalThis.setTimeout = originalTimer;
  if (documentDescriptor) Object.defineProperty(globalThis, 'document', documentDescriptor);
  else Reflect.deleteProperty(globalThis, 'document');
  if (claudeDescriptor) Object.defineProperty(globalThis, 'claude', claudeDescriptor);
  else Reflect.deleteProperty(globalThis, 'claude');
}
console.log(
  'PASS Word download: Hebrew/English packages in five templates, unchanged facts, intact Hebrew filename and MIME, cleanup on success/failure, artifact passthrough and cancellation',
);
