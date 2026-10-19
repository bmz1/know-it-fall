import { questionImageKey, type GameSet } from "@kif/protocol"

// Question images in R2 under sets/<setId>/<imageId>. The editor uploads an
// image before the set that uses it is saved, so a save only prunes images
// that are unreferenced and old enough not to belong to an edit in progress.

const UNSAVED_GRACE_MS = 24 * 60 * 60 * 1000

const imagesOf = (set: GameSet): Set<string> =>
  new Set(
    [...set.categories.flatMap((c) => c.questions), ...set.race].flatMap((q) => (q.image ? [q.image] : [])),
  )

const listKeys = async (bucket: R2Bucket, setId: string): Promise<R2Object[]> => {
  const objects: R2Object[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix: questionImageKey(setId, ""), ...(cursor ? { cursor } : {}) })
    objects.push(...page.objects)
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return objects
}

// R2 deletes at most 1000 keys per call.
const deleteKeys = async (bucket: R2Bucket, keys: string[]) => {
  for (let i = 0; i < keys.length; i += 1000) await bucket.delete(keys.slice(i, i + 1000))
}

/** Deletes a saved set's images that no question uses any more. */
export const pruneImages = async (bucket: R2Bucket, set: GameSet, now = Date.now()): Promise<void> => {
  const used = imagesOf(set)
  const stale = (await listKeys(bucket, set.id))
    .filter((o) => !used.has(o.key) && now - o.uploaded.getTime() > UNSAVED_GRACE_MS)
    .map((o) => o.key)
  await deleteKeys(bucket, stale)
}

/** Deletes every image of a deleted set. */
export const deleteImages = async (bucket: R2Bucket, setId: string): Promise<void> => {
  await deleteKeys(
    bucket,
    (await listKeys(bucket, setId)).map((o) => o.key),
  )
}
