<?php

declare(strict_types=1);

namespace Igniter\Local\Database\Factories;

use Igniter\Flame\Database\Factories\Factory;
use Igniter\Local\Models\Location;
use Override;

class LocationFactory extends Factory
{
    protected $model = Location::class;

    #[Override]
    public function definition(): array
    {
        return [
            'location_name' => fake()->text(32),
            'location_email' => fake()->email,
            'location_address_1' => fake()->streetAddress,
            'location_country_id' => fake()->numberBetween(1, 200),
            'is_auto_lat_lng' => false,
            'location_lat' => fake()->latitude,
            'location_lng' => fake()->longitude,
            'location_status' => true,
        ];
    }
}
