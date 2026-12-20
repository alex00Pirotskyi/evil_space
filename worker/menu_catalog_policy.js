const drinkGroups = new Set([
  'classic-coffee', 'raf-coffee', 'signature-drinks', 'matcha', 'teapot',
  'iced-tea', 'refreshers', 'smoothies', 'fresh-juice', 'drinks', 'beverages',
]);

export function isDrinkGroup(groupKey) {
  return drinkGroups.has(groupKey);
}

// Compatibility with menu catalogs already published to D1.
// Existing orders must keep their historical catalog and item IDs; we only
// curate the active view and future publishes. This transformation is pure.
export function curateLegacyMenuGroups(groups) {
  if (!Array.isArray(groups)) return [];

  const coworkingExists = groups.some(group => group?.id === 'coworking');
  const monthly = coworkingExists
    ? groups.flatMap(group => Array.isArray(group?.items) ? group.items : [])
      .find(item => item?.id === 'coworking-month')
    : null;

  const result = [];
  for (const group of groups) {
    if (!group || group.id === 'storage-locker') continue;
    const sourceItems = Array.isArray(group.items) ? group.items : [];
    const items = sourceItems.filter(item =>
      item && item.id !== 'storage-locker-month' &&
      !(monthly && group.id !== 'coworking' && item.id === 'coworking-month'));

    if (group.id === 'coworking' && monthly &&
        !items.some(item => item.id === 'coworking-month')) {
      items.push(monthly);
    }
    // Keep ordinary empty draft groups. Only remove groups emptied by
    // discontinuing an item or relocating Monthly Desk to Coworking.
    if (items.length || sourceItems.length === 0) result.push({ ...group, items });
  }
  return [...result.filter(g=>g.id==='coworking'), ...result.filter(g=>g.id!=='coworking')];
}

export function discontinuedMenuItem(id) {
  return id === 'storage-locker-month';
}

export function canonicalMenuGroupForItem(itemKey, groupKey) {
  return itemKey === 'coworking-month' ? 'coworking' : groupKey;
}

export const PRIVATE_OFFICE_ID = 'coworking-private-office';

// An inquiry has no invented price and no orderable D1 row.
export function inquiryOnlyMenuItem(id) { return id === PRIVATE_OFFICE_ID; }
export function validInquiryItem(item, groupId) {
  return groupId === 'coworking' && inquiryOnlyMenuItem(item?.id) &&
    item?.inquiryOnly === true && item.priceVnd === null &&
    (item.options == null || (Array.isArray(item.options) && item.options.length === 0));
}
export function mergeInquiryItems(groups, sourceJson, includeDisabled=false) {
  const output=groups.map(group=>({...group,items:group.items.filter(item=>!inquiryOnlyMenuItem(item.id))}));
  let source;
  try { source=typeof sourceJson==='string'?JSON.parse(sourceJson):sourceJson; }
  catch (_) { return curateLegacyMenuGroups(output); }
  for(const group of Array.isArray(source?.groups)?source.groups:[]) {
    for(const item of Array.isArray(group?.items)?group.items:[]) {
      if(!validInquiryItem(item,group.id)||(!includeDisabled&&item.enabled===false))continue;
      let target=output.find(g=>g.id===group.id);
      if(!target){target={id:group.id,name:group.name,items:[]};output.push(target);}
      if(!target.items.some(i=>i.id===item.id))target.items.push({
        id:item.id,name:item.name,priceVnd:null,inquiryOnly:true,
        enabled:item.enabled!==false,description:item.description??null,options:[]
      });
    }
  }
  return curateLegacyMenuGroups(output);
}
