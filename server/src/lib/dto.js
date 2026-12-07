export const userDto = (u) => ({
  id: String(u._id),
  employeeId: u.employeeId,
  name: u.name,
  email: u.email,
  role: u.role,
  subsidiary: u.subsidiary ? String(u.subsidiary._id ?? u.subsidiary) : null,
  offices: (u.offices || []).map((o) => String(o._id ?? o)),
  active: u.active,
  mustChangePassword: u.mustChangePassword,
  faceEnrolled: !!u.face?.enrolledAt,
  faceEnrolledAt: u.face?.enrolledAt ?? null,
});
