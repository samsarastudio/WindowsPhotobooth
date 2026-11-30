export function galleryCovers(collection) {
  const photos = (collection.photos || []).filter(p => !p.type || p.type === 'image');
  const design = collection.design || {};
  const desktop = photos.find(p => p.id === collection.coverId) || photos[0];
  const mobile = photos.find(p => p.id === design.mobileCoverId);
  return {
    desktop,
    mobile: mobile || desktop,
    mobileFocalX: mobile ? design.mobileFocalX ?? 50 : design.focalX,
    mobileFocalY: mobile ? design.mobileFocalY ?? 50 : design.focalY,
  };
}
