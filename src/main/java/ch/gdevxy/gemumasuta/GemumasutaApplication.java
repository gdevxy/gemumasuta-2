package ch.gdevxy.gemumasuta;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class GemumasutaApplication {

	static void main(String[] args) {
		SpringApplication.run(GemumasutaApplication.class, args);
	}
}
