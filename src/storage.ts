export const call = window.studio.invoke
export const upload = async (id: string, name: string, data: Blob) =>
  call('upload', id, name, new Uint8Array(await data.arrayBuffer()))
