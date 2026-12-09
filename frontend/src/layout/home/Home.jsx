import HomeHero from './HomeHero';
import FeaturedCars from './FeaturedCars';
import '../../styles/home/Home.css';

function Home() {
    return (
        <main className="home">
            <HomeHero />
            <FeaturedCars />
        </main>
    );
}

export default Home;
