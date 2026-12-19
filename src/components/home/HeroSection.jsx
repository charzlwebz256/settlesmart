import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

export default function HeroSection({ hasProfile, onStartWizard }) {
  return (
    <section className="relative overflow-hidden">
      {/* Gradient Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-background to-accent/5" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
      <div className="absolute bottom-0 left-0 w-72 h-72 bg-accent/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

      <div className="relative max-w-7xl mx-auto px-4 pt-10 pb-12 sm:pt-12 sm:pb-16 md:pt-20 md:pb-24 flex flex-row items-start gap-4 sm:gap-6 md:gap-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex-1 md:flex-1">
          
          <h1 className="mb-4 font-heading font-extrabold text-2xl leading-[1.15] text-foreground break-words sm:mb-5 sm:text-4xl sm:leading-[1.15] md:text-5xl md:leading-[1.1] lg:text-6xl">
            Start Your New Life{' '}
            <br />
            <span className="font-bold text-lg text-muted-foreground sm:text-2xl md:text-3xl lg:text-4xl">
              with Confidence
            </span>
          </h1>

          <p className="mb-6 max-w-xl text-sm leading-relaxed text-muted-foreground break-words sm:mb-8 sm:text-base md:text-lg">
            Free settlement services, housing, jobs, education, and more all in one place. Personalized for your
            journey as a newcomer to Canada.
          </p>

          <div className="flex flex-wrap gap-3">
            {!hasProfile ?
            <Button
              size="lg"
              onClick={onStartWizard}
              className="rounded-xl gap-2 font-semibold text-base h-12 px-6 bg-primary hover:bg-primary/90"
            >
              <Sparkles className="w-4 h-4" />
              Build My Checklist
              <ArrowRight className="w-4 h-4" />
            </Button> :

            <Button
              size="lg"
              onClick={onStartWizard}
              className="rounded-xl gap-2 font-semibold text-base h-12 px-6 bg-primary hover:bg-primary/90"
            >
              <Sparkles className="w-4 h-4" />
              Build My Checklist
              <ArrowRight className="w-4 h-4" />
            </Button>
            }
            <Link to="/services">
              <Button variant="outline" size="lg" className="rounded-xl font-semibold text-base h-12 px-6">
                Browse Services
              </Button>
            </Link>
          </div>
        </motion.div>

        <motion.img
          src="https://liveassets.ca/wp-content/uploads/2022/01/section-planningforcanada-1.png"
          alt="Planning for Canada"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="hidden w-2/5 flex-shrink-0 rounded-2xl object-cover sm:block md:w-2/5"
        />
      </div>
    </section>);

}