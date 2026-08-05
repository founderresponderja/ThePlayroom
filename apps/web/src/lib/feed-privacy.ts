type ApproxLocation = Record<string, unknown> | null | undefined

type Coordinates = {
  lat: number
  lng: number
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return value
}

export function extractCoordinates(location: ApproxLocation): Coordinates | null {
  if (!location || typeof location !== 'object') return null

  const latCandidate = (location as Record<string, unknown>).lat ?? (location as Record<string, unknown>).approxLat
  const lngCandidate = (location as Record<string, unknown>).lng ?? (location as Record<string, unknown>).approxLng

  const lat = toFiniteNumber(latCandidate)
  const lng = toFiniteNumber(lngCandidate)

  if (lat == null || lng == null) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null

  return { lat, lng }
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180
}

export function haversineDistanceKm(origin: Coordinates, target: Coordinates): number {
  const earthRadiusKm = 6371
  const dLat = toRadians(target.lat - origin.lat)
  const dLng = toRadians(target.lng - origin.lng)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(origin.lat)) * Math.cos(toRadians(target.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return earthRadiusKm * c
}

export function distanceKmRounded(origin: Coordinates | null, target: Coordinates | null): number | null {
  if (!origin || !target) return null
  const km = haversineDistanceKm(origin, target)
  return Math.max(1, Math.round(km))
}

export function sanitizeFeedCandidate<T extends Record<string, unknown>>(
  candidate: T,
  currentUserCoordinates: Coordinates | null,
): Omit<T, 'approxLocation'> & { distanceKm: number | null } {
  const { approxLocation, ...safeCandidate } = candidate as T & { approxLocation?: ApproxLocation }
  const candidateCoordinates = extractCoordinates(approxLocation)

  return {
    ...(safeCandidate as Omit<T, 'approxLocation'>),
    distanceKm: distanceKmRounded(currentUserCoordinates, candidateCoordinates),
  }
}
