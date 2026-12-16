import { createHash, randomBytes } from 'node:crypto';
import { ApiError } from './google';
import { brochureFileLimit, parseBrochure, parseBrochureOrganization, type BrochureOrganization, type EventBrochure } from './event-brochure';
import { organizationImageId } from './organization-image-ref';
import { organizationImage } from './organization-images';
import { resolveCatalogSelection } from './presentation-organizations';
import { checkPublicFolder, download, files, folderId, publicationReader, upload } from './website/storage';

type SharedOrganization = Omit<BrochureOrganization, 'image'> & { asset: number };
type PublicSnapshot = {
  content: EventBrochure;
  sponsors: SharedOrganization[];
  partners: SharedOrganization[];
  assets: string[];
};

const marker = "properties has { key='publicPresentation' and value='active' }";
const readerFolder = () => folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID');
const ownerKey = (id: string) => createHash('sha256').update(id).digest('hex');

function activeShares(token: string, parent: string, id: string) {
  return files(token, parent, `mimeType='application/json' and ${marker} and properties has { key='presentationOwner' and value='${ownerKey(id)}' }`, 'createdTime desc');
}

export async function publicLinkFor(token: string, id: string) {
  if (!process.env.BONAIRE_CMS_PUBLIC_FOLDER_ID) return null;
  const result = await activeShares(token, readerFolder(), id);
  const key = result.files[0]?.properties?.presentationKey;
  return key && /^[a-f0-9]{32}$/.test(key) ? `/share/${key}` : null;
}

export async function publishPresentation(token: string, id: string, content: EventBrochure) {
  const parent = readerFolder();
  await checkPublicFolder(await publicationReader(), parent);
  const organizations = await resolveCatalogSelection(token, content, true);
  const all = [...organizations.sponsors, ...organizations.partners];
  const sourceIds = new Map<string, string>();
  for (const entry of all) {
    const source = organizationImageId(entry.image);
    if (!source) throw new ApiError(400, `Reemplazá la imagen de «${entry.name}» por una subida a Drive desde Sponsors o Partners.`);
    sourceIds.set(entry.image, source);
  }
  const current = (await activeShares(token, parent, id)).files[0];
  const existingKey = current?.properties?.presentationKey;
  const key = existingKey && /^[a-f0-9]{32}$/.test(existingKey) ? existingKey : randomBytes(16).toString('hex');
  const assets: string[] = [];
  const assetIndexes = new Map<string, number>();
  for (const [image, source] of sourceIds) {
    const bytes = await organizationImage(token, source);
    const name = `logo-${createHash('sha256').update(bytes).digest('hex')}.webp`;
    const existing = await files(token, parent, `name='${name}' and mimeType='image/webp' and properties has { key='presentationImage' and value='1' }`, 'createdTime', '1');
    const copy = existing.files[0] ?? await upload(token, name, 'image/webp', bytes, { parent, properties: { presentationImage: '1' } });
    assetIndexes.set(image, assets.push(copy.id) - 1);
  }
  const shared = ({ image, name, description, website }: BrochureOrganization): SharedOrganization =>
    ({ name, description, website, asset: assetIndexes.get(image)! });
  const snapshot: PublicSnapshot = {
    content: { ...content, sponsors: [], partners: [], sponsorIds: [], partnerIds: [] },
    sponsors: organizations.sponsors.map(shared),
    partners: organizations.partners.map(shared),
    assets,
  };
  const properties = { publicPresentation: 'active', presentationOwner: ownerKey(id), presentationKey: key };
  await upload(token, `presentation-${key}.json`, 'application/json', Buffer.from(JSON.stringify(snapshot)),
    current ? { id: current.id, properties } : { parent, properties });
  return `/share/${key}`;
}

export async function revokePresentation(token: string, id: string) {
  const parent = readerFolder();
  const { files: shares } = await activeShares(token, parent, id);
  await Promise.all(shares.map(file => upload(token, file.name, 'application/json', Buffer.from('{}'), {
    id: file.id, properties: { publicPresentation: 'revoked' },
  })));
}

export async function readPublicShare(key: string) {
  if (!/^[a-f0-9]{32}$/.test(key)) throw new ApiError(404, 'Presentación no disponible.');
  const reader = await publicationReader();
  const parent = readerFolder();
  const result = await files(reader, parent, `mimeType='application/json' and ${marker} and properties has { key='presentationKey' and value='${key}' }`, 'createdTime desc', '1');
  const file = result.files[0];
  if (!file) throw new ApiError(404, 'Presentación no disponible.');
  const raw = JSON.parse((await download(reader, file.id, brochureFileLimit)).toString('utf8')) as PublicSnapshot;
  const assets = raw.assets;
  function organizations(entries: SharedOrganization[], isPartner: boolean) {
    return entries.map(entry => {
      if (!Number.isInteger(entry.asset) || !/^[\w-]{1,150}$/.test(assets[entry.asset] ?? '')) {
        throw new ApiError(404, 'Imagen no disponible.');
      }
      return {
        ...parseBrochureOrganization({ ...entry, image: 'https://example.invalid/logo.webp' }, isPartner),
        image: `/share/${key}/images/${entry.asset}-${assets[entry.asset]}`,
      };
    });
  }
  const content = parseBrochure(raw.content, false);
  const sponsors = content.sections.sponsors ? raw.sponsors : [];
  const partners = content.sections.partners ? raw.partners : [];
  const visible = new Set([...sponsors, ...partners].map(entry => entry.asset));
  return {
    reader, parent, content,
    assets: assets.map((asset, index) => visible.has(index) ? asset : undefined),
    organizations: { sponsors: organizations(sponsors, false), partners: organizations(partners, true) },
  };
}
