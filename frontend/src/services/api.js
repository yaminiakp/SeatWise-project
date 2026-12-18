import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authApi = {
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const publicApi = {
  getStats: () => api.get('/public/stats'),
  lookupSeat: (rollNumber) =>
    api.get('/public/seat-lookup', { params: { rollNumber } }),
};

export const academicApi = {
  getDepartments: () => api.get('/academic/departments'),
  createDepartment: (data) => api.post('/academic/departments', data),
  updateDepartment: (id, data) => api.put(`/academic/departments/${id}`, data),
  deleteDepartment: (id) => api.delete(`/academic/departments/${id}`),

  getBranches: (params) => api.get('/academic/branches', { params }),
  createBranch: (data) => api.post('/academic/branches', data),
  updateBranch: (id, data) => api.put(`/academic/branches/${id}`, data),
  deleteBranch: (id) => api.delete(`/academic/branches/${id}`),

  getAcademicYears: () => api.get('/academic/academic-years'),
  createAcademicYear: (data) => api.post('/academic/academic-years', data),
  updateAcademicYear: (id, data) => api.put(`/academic/academic-years/${id}`, data),
  deleteAcademicYear: (id) => api.delete(`/academic/academic-years/${id}`),

  getSemesters: () => api.get('/academic/semesters'),
  createSemester: (data) => api.post('/academic/semesters', data),
  updateSemester: (id, data) => api.put(`/academic/semesters/${id}`, data),
  deleteSemester: (id) => api.delete(`/academic/semesters/${id}`),

  getSubjects: (params) => api.get('/academic/subjects', { params }),
  createSubject: (data) => api.post('/academic/subjects', data),
  updateSubject: (id, data) => api.put(`/academic/subjects/${id}`, data),
  deleteSubject: (id) => api.delete(`/academic/subjects/${id}`),

  getOfficers: (params) => api.get('/academic/officers', { params }),
  createOfficer: (data) => api.post('/academic/officers', data),
  updateOfficer: (id, data) => api.put(`/academic/officers/${id}`, data),
  deleteOfficer: (id) => api.delete(`/academic/officers/${id}`),

  getStudents: (params) => api.get('/academic/students', { params }),
  createStudent: (data) => api.post('/academic/students', data),
  updateStudent: (id, data) => api.put(`/academic/students/${id}`, data),
  deleteStudent: (id) => api.delete(`/academic/students/${id}`),
  importStudentsCsv: (csvText) => api.post('/academic/students/import-csv', { csvText }),
};

export const infrastructureApi = {
  getBuildings: () => api.get('/infrastructure/buildings'),
  createBuilding: (data) => api.post('/infrastructure/buildings', data),
  updateBuilding: (id, data) => api.put(`/infrastructure/buildings/${id}`, data),
  deleteBuilding: (id) => api.delete(`/infrastructure/buildings/${id}`),

  getFloors: (params) => api.get('/infrastructure/floors', { params }),
  createFloor: (data) => api.post('/infrastructure/floors', data),
  updateFloor: (id, data) => api.put(`/infrastructure/floors/${id}`, data),
  deleteFloor: (id) => api.delete(`/infrastructure/floors/${id}`),

  getHalls: (params) => api.get('/infrastructure/halls', { params }),
  createHall: (data) => api.post('/infrastructure/halls', data),
  updateHall: (id, data) => api.put(`/infrastructure/halls/${id}`, data),
  deleteHall: (id) => api.delete(`/infrastructure/halls/${id}`),
};

export const examApi = {
  getAll: (params) => api.get('/examinations', { params }),
  getById: (id) => api.get(`/examinations/${id}`),
  checkClashes: (data) => api.post('/examinations/check-clashes', data),
  create: (data) => api.post('/examinations', data),
  update: (id, data) => api.put(`/examinations/${id}`, data),
  remove: (id) => api.delete(`/examinations/${id}`),
};

export const seatingApi = {
  getAllPlans: () => api.get('/seating'),
  getByExam: (examId) => api.get(`/seating/exam/${examId}`),
  generate: (examId, hallIds) => api.post(`/seating/exam/${examId}/generate`, { hallIds }),
  validate: (planId) => api.post(`/seating/${planId}/validate`),
  swap: (planId, payload) => api.post(`/seating/${planId}/swap`, payload),
  review: (planId) => api.post(`/seating/${planId}/review`),
  publish: (planId) => api.post(`/seating/${planId}/publish`),
  lock: (planId) => api.post(`/seating/${planId}/lock`),
  unlock: (planId, reason) => api.post(`/seating/${planId}/unlock`, { reason }),
  downloadFile: (url, filename) =>
    api.get(url, { responseType: 'blob' }).then((res) => {
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    }),
};

export const studentApi = {
  getDashboard: () => api.get('/student/dashboard'),
  downloadHallTicket: (examId, filename = 'HallTicket.pdf') =>
    api
      .get(`/student/hall-ticket/${examId}/pdf`, { responseType: 'blob' })
      .then((res) => {
        const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = blobUrl;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(blobUrl);
      }),
};

export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getReports: () => api.get('/analytics/reports'),
  getAuditLogs: (params) => api.get('/analytics/audit-logs', { params }),
};

export default api;
