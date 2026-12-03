export const isRiderAssignedToOrder = (rider, order) => Boolean(
  rider?.id
  && order?.riderId
  && String(rider.id) === String(order.riderId)
);
