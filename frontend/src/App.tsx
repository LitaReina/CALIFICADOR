import React from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { AppProvider } from "./context/AppContext";
import Home from "./pages/Home";
import TemplateBuilder from "./pages/TemplateBuilder";
import AnswerKeyPage from "./pages/AnswerKeyPage";
import GradeStudents from "./pages/GradeStudents";
import Reports from "./pages/Reports";

const App: React.FC = () => {
  return (
    <AppProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/plantillas" element={<TemplateBuilder />} />
          <Route path="/clave" element={<AnswerKeyPage />} />
          <Route path="/calificar" element={<GradeStudents />} />
          <Route path="/reporte" element={<Reports />} />
        </Route>
      </Routes>
    </AppProvider>
  );
};

export default App;
