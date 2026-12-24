const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

/**
 * 각 점을 앞선 점 가운데 가장 가까운 점과 이어, 끊긴 곳 없는 그래프를 만든다.
 * @param {{x: number, y: number}[]} points
 * @returns {[number, number][]} [점, 이어진 앞선 점] 순서의 번호 쌍
 */
export function linkNearest(points) {
  return points.slice(1).map((point, offset) => {
    const earlier = points.slice(0, offset + 1)
    const nearest = earlier.reduce(
      (best, candidate, index) => (distanceSquared(point, candidate) < distanceSquared(point, earlier[best]) ? index : best),
      0,
    )
    return [offset + 1, nearest]
  })
}
