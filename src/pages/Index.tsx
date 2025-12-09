import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Activity, FileText, Shield, Zap, Users, Clock } from "lucide-react";
import heroImage from "@/assets/hero-xray.png";

const Index = () => {
  return (
    <div className="min-h-screen gradient-hero">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center">
              <Activity className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="font-bold text-xl text-foreground">MedXRay AI</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-muted-foreground hover:text-foreground transition-colors">Tính năng</a>
            <a href="#how-it-works" className="text-muted-foreground hover:text-foreground transition-colors">Cách hoạt động</a>
            <a href="#about" className="text-muted-foreground hover:text-foreground transition-colors">Về chúng tôi</a>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link to="/auth">Đăng nhập</Link>
            </Button>
            <Button variant="hero" asChild>
              <Link to="/auth?mode=signup">Bắt đầu ngay</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8 animate-slide-up">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-medical-blue-light text-primary text-sm font-medium">
                <Zap className="w-4 h-4" />
                Công nghệ AI tiên tiến
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight text-balance">
                Tự động hóa báo cáo
                <span className="gradient-primary bg-clip-text text-transparent"> X-Ray </span>
                cho bác sĩ
              </h1>
              <p className="text-lg text-muted-foreground max-w-lg">
                Tải lên hình ảnh X-Ray và nhận báo cáo chẩn đoán chuyên nghiệp được tạo bởi AI trong vài giây. Tiết kiệm thời gian, nâng cao độ chính xác.
              </p>
              <div className="flex flex-wrap gap-4">
                <Button variant="hero" size="xl" asChild>
                  <Link to="/auth?mode=signup">
                    Dùng thử miễn phí
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                </Button>
                <Button variant="hero-outline" size="xl" asChild>
                  <Link to="#how-it-works">Tìm hiểu thêm</Link>
                </Button>
              </div>
              <div className="flex items-center gap-8 pt-4">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-medical-teal" />
                  <span className="text-sm text-muted-foreground">500+ Bác sĩ</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-medical-teal" />
                  <span className="text-sm text-muted-foreground">10k+ Báo cáo</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-medical-teal" />
                  <span className="text-sm text-muted-foreground">30s / Báo cáo</span>
                </div>
              </div>
            </div>
            <div className="relative animate-fade-in" style={{ animationDelay: '0.3s' }}>
              <div className="absolute inset-0 gradient-primary opacity-20 blur-3xl rounded-3xl"></div>
              <img 
                src={heroImage} 
                alt="X-Ray AI Analysis" 
                className="relative rounded-2xl shadow-2xl w-full animate-float"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-4 bg-background">
        <div className="container mx-auto">
          <div className="text-center mb-16 space-y-4">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">Tính năng nổi bật</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Giải pháp toàn diện giúp bác sĩ tối ưu hóa quy trình chẩn đoán hình ảnh
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: Zap,
                title: "Phân tích nhanh",
                description: "AI phân tích hình ảnh X-Ray chỉ trong vài giây với độ chính xác cao",
                color: "bg-medical-blue-light text-primary"
              },
              {
                icon: FileText,
                title: "Báo cáo chuyên nghiệp",
                description: "Tạo báo cáo theo chuẩn y khoa, dễ dàng chỉnh sửa và xuất file",
                color: "bg-medical-teal-light text-medical-teal"
              },
              {
                icon: Shield,
                title: "Bảo mật dữ liệu",
                description: "Mã hóa end-to-end, tuân thủ quy định bảo mật y tế HIPAA",
                color: "bg-success-light text-success"
              }
            ].map((feature, index) => (
              <div 
                key={index} 
                className="group p-8 rounded-2xl bg-card border border-border hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                <div className={`w-14 h-14 rounded-xl ${feature.color} flex items-center justify-center mb-6`}>
                  <feature.icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-3">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 px-4 bg-muted/50">
        <div className="container mx-auto">
          <div className="text-center mb-16 space-y-4">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">Cách hoạt động</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Chỉ 3 bước đơn giản để có báo cáo X-Ray chuyên nghiệp
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: "01", title: "Tải ảnh X-Ray", description: "Upload hình ảnh X-Ray từ máy tính hoặc thiết bị di động" },
              { step: "02", title: "AI phân tích", description: "Hệ thống AI tự động phát hiện và phân tích các bất thường" },
              { step: "03", title: "Nhận báo cáo", description: "Xem, chỉnh sửa và xuất báo cáo theo định dạng mong muốn" }
            ].map((item, index) => (
              <div key={index} className="relative">
                <div className="text-8xl font-bold text-primary/10 absolute -top-4 left-0">{item.step}</div>
                <div className="relative pt-12 pl-4">
                  <h3 className="text-xl font-semibold text-foreground mb-3">{item.title}</h3>
                  <p className="text-muted-foreground">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="relative overflow-hidden rounded-3xl gradient-primary p-12 md:p-16 text-center">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmZmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')] opacity-50"></div>
            <div className="relative z-10 space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold text-primary-foreground">
                Sẵn sàng nâng cao hiệu quả công việc?
              </h2>
              <p className="text-primary-foreground/80 max-w-xl mx-auto">
                Đăng ký ngay để trải nghiệm công nghệ AI tiên tiến trong chẩn đoán hình ảnh X-Ray
              </p>
              <Button 
                size="xl" 
                className="bg-background text-primary hover:bg-background/90 shadow-xl"
                asChild
              >
                <Link to="/auth?mode=signup">
                  Đăng ký miễn phí
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="about" className="bg-foreground text-background py-12 px-4">
        <div className="container mx-auto">
          <div className="grid md:grid-cols-4 gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                  <Activity className="w-6 h-6 text-primary-foreground" />
                </div>
                <span className="font-bold text-xl">MedXRay AI</span>
              </div>
              <p className="text-muted-foreground text-sm">
                Giải pháp AI hàng đầu cho phân tích hình ảnh X-Ray y tế
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Sản phẩm</h4>
              <ul className="space-y-2 text-muted-foreground text-sm">
                <li><a href="#" className="hover:text-background transition-colors">Tính năng</a></li>
                <li><a href="#" className="hover:text-background transition-colors">Bảng giá</a></li>
                <li><a href="#" className="hover:text-background transition-colors">API</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Hỗ trợ</h4>
              <ul className="space-y-2 text-muted-foreground text-sm">
                <li><a href="#" className="hover:text-background transition-colors">Hướng dẫn</a></li>
                <li><a href="#" className="hover:text-background transition-colors">Liên hệ</a></li>
                <li><a href="#" className="hover:text-background transition-colors">FAQ</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Pháp lý</h4>
              <ul className="space-y-2 text-muted-foreground text-sm">
                <li><a href="#" className="hover:text-background transition-colors">Điều khoản</a></li>
                <li><a href="#" className="hover:text-background transition-colors">Bảo mật</a></li>
                <li><a href="#" className="hover:text-background transition-colors">HIPAA</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-muted-foreground/20 mt-8 pt-8 text-center text-muted-foreground text-sm">
            © 2024 MedXRay AI. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
