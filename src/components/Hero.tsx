import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { Sparkles, Rocket, TrendingUp, Shield, BrainCircuit, Layers3, Zap, ArrowDown } from "lucide-react";
import { Link } from "react-router-dom";

interface HeroProps {
  onGenerateClick: () => void;
  onValidateClick: () => void;
}

const Hero = ({ onGenerateClick, onValidateClick }: HeroProps) => {
  const heroRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : -100]);
  const glowOpacity = useTransform(scrollYProgress, [0, 0.7, 1], [0.45, 0.25, 0.1]);

  const featureCards = [
    { icon: BrainCircuit, title: "Signal Intelligence", description: "Real-time trend clustering and demand pattern scoring." },
    { icon: Layers3, title: "Launch Stack", description: "Go-to-market assets, positioning, and growth loops in one flow." },
    { icon: Zap, title: "Execution Speed", description: "From concept to clear next actions with AI-guided acceleration." },
  ];

  return (
    <section ref={heroRef} className="relative min-h-screen flex items-center justify-center overflow-hidden px-4 py-16">
      {/* Background effects */}
      <motion.div className="absolute inset-0 bg-hero-glow" style={{ opacity: glowOpacity }} />
      <div className="absolute inset-0 bg-mesh opacity-40" />
      <div className="floating-orb w-96 h-96 bg-primary/30 -top-48 -left-48" style={{ animationDelay: "0s" }} />
      <div className="floating-orb w-64 h-64 bg-primary/20 top-1/4 right-0" style={{ animationDelay: "2s" }} />
      <div className="floating-orb w-80 h-80 bg-success/10 bottom-0 left-1/4" style={{ animationDelay: "4s" }} />

      {/* Grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `linear-gradient(hsl(var(--foreground)) 1px, transparent 1px),
                           linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      <motion.div className="relative z-10 max-w-6xl mx-auto text-center" style={{ y: parallaxY }}>
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-8"
        >
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-primary">AI-Powered Business Intelligence</span>
        </motion.div>

        {/* Main headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="font-display text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-6"
        >
          <span className="text-foreground">Build Your</span>
          <br />
          <span className="text-gradient">Billion-Dollar Idea</span>
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto mb-12"
        >
          From ideation to launch. AI analyzes markets, validates concepts, and builds your business infrastructure in minutes.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-4 justify-center items-center"
        >
          <button onClick={onGenerateClick} className="btn-primary text-lg group">
            <Rocket className="w-5 h-5 mr-2 group-hover:rotate-12 transition-transform" />
            Generate Business Ideas
          </button>
          <button onClick={onValidateClick} className="btn-secondary text-lg group">
            <TrendingUp className="w-5 h-5 mr-2 group-hover:scale-110 transition-transform" />
            Validate My Idea
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="mt-10 grid gap-4 md:grid-cols-3 text-left"
        >
          {featureCards.map((feature) => (
            <motion.div
              key={feature.title}
              whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.01 }}
              className="glass-panel p-5 rounded-2xl border border-border/50"
            >
              <feature.icon className="w-5 h-5 text-primary mb-3" />
              <h3 className="font-display text-lg font-semibold mb-1">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Admin Link */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="mt-8"
        >
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            <Shield className="w-4 h-4" />
            Admin Dashboard
          </Link>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="grid grid-cols-3 gap-8 mt-20 max-w-2xl mx-auto"
        >
          {[
            { value: "10K+", label: "Ideas Generated" },
            { value: "94%", label: "Success Rate" },
            { value: "$2.4M", label: "Revenue Created" },
          ].map((stat, index) => (
            <div key={index} className="text-center">
              <div className="text-3xl md:text-4xl font-display font-bold text-gradient">{stat.value}</div>
              <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-10 flex flex-wrap justify-center gap-3 text-xs text-muted-foreground"
        >
          {["Stripe", "HubSpot", "Notion", "Slack", "Google Ads", "Shopify"].map((integration) => (
            <span key={integration} className="glass-panel px-3 py-1.5 rounded-full border border-border/40">
              {integration} ready
            </span>
          ))}
        </motion.div>

        <motion.button
          type="button"
          aria-label="Explore the platform"
          onClick={onGenerateClick}
          animate={prefersReducedMotion ? undefined : { y: [0, 6, 0] }}
          transition={prefersReducedMotion ? undefined : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="mt-10 inline-flex flex-col items-center gap-1 text-muted-foreground hover:text-primary transition-colors"
        >
          <span className="text-xs uppercase tracking-[0.2em]">Explore</span>
          <ArrowDown className="w-4 h-4" />
        </motion.button>
      </motion.div>
    </section>
  );
};

export default Hero;
