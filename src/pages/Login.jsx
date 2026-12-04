import React from "react";
import { useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import { authAPI } from "../services/api";
import { LoginView, setStoredAuth } from "../shared";

const Login = () => {
  const navigate = useNavigate();

  const handleSubmit = async ({ email, password }) => {
    const response = await authAPI.login(email, password);
    const data = response.data;
    if (data.access_token) {
      setStoredAuth(data.access_token, data.user || { email, role: "admin" });
      navigate("/dashboard");
    }
  };

  return (
    <LoginView
      portalName="Central Email Portal"
      subtitle="SMTP Gateways, Templates & OTP Verification Service"
      icon={Mail}
      onSubmit={handleSubmit}
    />
  );
};

export default Login;
