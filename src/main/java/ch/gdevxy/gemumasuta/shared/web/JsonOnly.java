package ch.gdevxy.gemumasuta.shared.web;

import org.springframework.http.converter.HttpMessageConverters.ServerBuilder;
import org.springframework.http.converter.yaml.JacksonYamlHttpMessageConverter;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** The files of the games are YAML, and Spring would offer it to everybody as soon as it can read it. */
@Component
class JsonOnly implements WebMvcConfigurer {

	@Override
	public void configureMessageConverters(ServerBuilder builder) {
		builder.configureMessageConvertersList(converters -> converters.removeIf(JacksonYamlHttpMessageConverter.class::isInstance));
	}
}
