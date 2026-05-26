export async function getDisplayName(uid) { return uid?.slice(0, 8) + '…' }
export default { getDisplayName }
