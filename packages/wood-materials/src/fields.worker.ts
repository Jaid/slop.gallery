import makeFields from './fields.ts'

const fields = makeFields()
globalThis.postMessage(fields, {transfer: Object.values(fields).map(({buffer}) => buffer)})
