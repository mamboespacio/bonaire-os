const imagePath = '/api/bonaire/organization-images/';

export const organizationUploadLimit = 4 * 1024 * 1024;

export function organizationImageId(value: string) {
  if (!value.startsWith(imagePath)) return null;
  const id = value.slice(imagePath.length);
  return /^[\w-]{1,150}$/.test(id) ? id : null;
}

export function organizationImagePath(id: string) {
  return imagePath + id;
}
